import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { db } from "../db/connection.js";
import type { AiAnalysisResult } from "../types/index.js";
import { AppError, ErrorCode, appLogger } from "../errors/index.js";
import { env } from "../config/env.js";

// OpenRouter config
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODELS = [
  "meta-llama/llama-4-maverick:free",
  "meta-llama/llama-4-scout:free",
  "google/gemma-3-27b-it:free",
  "nvidia/nemotron-nano-12b-v2-vl:free",
  "google/gemma-3-12b-it:free",
  "google/gemma-3-4b-it:free",
];

// ─── Modelo principal + rate limiter ─────────────────────────────────────────
// Gemma 3 27B: 30 RPM, 14.400 RPD — prácticamente ilimitado para hackathon
const PRIMARY_MODEL = "gemma-3-27b-it";
const PRIMARY_RPM = 30;                              // requests por minuto
const MIN_INTERVAL_MS = Math.ceil(60_000 / PRIMARY_RPM); // 2000ms entre requests

let lastAiCallAt = 0;

/** Retorna los ms restantes de cooldown. 0 = puede hacer request ya. */
export function getAiCooldownMs(): number {
  return Math.max(0, MIN_INTERVAL_MS - (Date.now() - lastAiCallAt));
}

const GEMINI_MODELS = [PRIMARY_MODEL]; 
const getGeminiUrl = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const VALIDATION_PROMPT = `Analizá esta imagen con cuidado.

Respondé ÚNICAMENTE con esta palabra exacta si la imagen NO es válida: INVALID

Una imagen NO es válida si:
- No es una fotografía real (dibujo, ilustración, CGI, IA generada, peluche, tatuaje)
- No contiene un perro o gato como sujeto principal
- Contiene texto de meme, chiste, frase humorística, quote viral, o caption que no tenga relación con una mascota perdida/encontrada

Una imagen SÍ es válida aunque tenga texto, si ese texto tiene contexto de mascota perdida o encontrada: "PERDIDO", "SE BUSCA", nombre del animal, número de teléfono, dirección, fecha, recompensa.

Si la imagen ES válida, respondé ÚNICAMENTE con una descripción en español de 1-2 oraciones. Incluí SOLO lo que SÍ ves: raza si es identificable, color y textura del pelaje, tamaño aproximado, y cualquier rasgo que lo haga único (manchas, patches de color, forma de las orejas, color de ojos si se distingue, collar si tiene). NUNCA menciones ausencia de algo ("no tiene", "sin", "no presenta", "no se observa"). Solo describí lo que está presente. Sin texto extra, markdown ni formato.`;

const ANALYSIS_PROMPT = `Analizá esta imagen y respondé ÚNICAMENTE con un JSON válido con esta estructura exacta:

{
  "is_real_photo": <true SOLO si es una fotografía real de una mascota apta para un reporte de animal perdido. false si: es dibujo, caricatura, ilustración, CGI, pintura, arte digital, peluche, tatuaje, O si contiene texto que sea un meme, chiste, frase humorística, quote viral o caption sin relación con mascota perdida. PERMITIDO: imágenes con texto del tipo "PERDIDO", "SE BUSCA", nombre, teléfono, dirección, fecha, recompensa — ese texto indica que es un cartel real de mascota perdida>,
  "quality_score": <0-100, calidad de la imagen para identificar la mascota>,
  "quality_issues": <array de strings: "blurry", "too_dark", "no_pet_visible", "too_far" — vacío si no hay problemas>,
  "species": <OBLIGATORIO usar exactamente uno de estos tres valores: "perro" si hay un perro, "gato" si hay un gato, "otro" en CUALQUIER otro caso (incluyendo si no hay animales, si hay otro animal, o si no se puede identificar)>,
  "breed": <raza estimada o "unknown">,
  "colors": <array de colores simples del animal en español, máximo 3, solo el nombre del color sin frases (ej: ["marrón", "blanco"], ["negro", "dorado"], ["gris"])>,
  "size": <"small" | "medium" | "large" — tamaño estimado del animal>,
  "markings": <descripción de marcas distintivas, collar, cicatrices — string vacío si no hay o no aplica>,
  "description": <1-2 oraciones en español describiendo SOLO las características físicas del animal: color de pelaje, tamaño, marcas, rasgos distintivos. NO menciones el fondo, la pose, objetos ni el entorno>,
  "confidence": <0-100, qué tan seguro estás de tu análisis>
}

No agregues texto antes ni después del JSON.`;

const openRouterResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string(),
        }),
      })
    )
    .min(1),
});

/**
 * Analiza imagen usando Gemini (prioridad si está configurado)
 */
async function analyzeWithGemini(imageInput: Buffer | string): Promise<AiAnalysisResult> {
  if (!env.GEMINI_API_KEY) {
    throw new Error("Gemini not configured");
  }

  // Prepare image data once
  let imageData: string;
  let mimeType: string;

  if (Buffer.isBuffer(imageInput)) {
    imageData = imageInput.toString("base64");
    mimeType = "image/webp";
  } else {
    // For URL, fetch and convert to base64
    const response = await fetch(imageInput);
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    imageData = buffer.toString("base64");
    mimeType = response.headers.get("content-type") || "image/jpeg";
  }

  let lastError = "";

  // Try multiple Gemini models
  for (const model of GEMINI_MODELS) {
    const requestBody = {
      contents: [
        {
          parts: [
            { text: ANALYSIS_PROMPT },
            {
              inline_data: {
                mime_type: mimeType,
                data: imageData,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        topK: 32,
        topP: 1,
        maxOutputTokens: 2048,
      },
    };

    try {
      const response = await fetch(`${getGeminiUrl(model)}?key=${env.GEMINI_API_KEY}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      if (response.status === 429) {
        lastError = `${model} rate-limited`;
        appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeWithGemini", `${model} rate-limited, trying next model`);
        continue;
      }

      if (!response.ok) {
        const errorText = await response.text();
        lastError = `${model} error: ${response.status}`;
        appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeWithGemini", `${model} failed: ${response.status}, trying next model`);
        continue;
      }

      const data = await response.json();
      
      // Extract text from Gemini response
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!content) {
        throw new Error("Gemini response did not contain text");
      }

      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("AI response did not contain valid JSON");
      }

      const aiJson = JSON.parse(jsonMatch[0]);

      const VALID_SPECIES = ["perro", "gato", "otro"] as const;
      type ValidSpecies = (typeof VALID_SPECIES)[number];
      const rawSpecies = String(aiJson.species ?? "otro");
      const species: ValidSpecies = (VALID_SPECIES as readonly string[]).includes(rawSpecies)
        ? (rawSpecies as ValidSpecies)
        : "otro";

      // Log success with model name
      appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeWithGemini", `✅ Success with ${model}`);

      return {
        is_real_photo: aiJson.is_real_photo ?? true,
        quality_score: aiJson.quality_score ?? 0,
        quality_issues: aiJson.quality_issues ?? [],
        species,
        breed: aiJson.breed ?? "unknown",
        colors: aiJson.colors ?? [],
        size: aiJson.size ?? "medium",
        markings: aiJson.markings ?? "",
        description: aiJson.description ?? "",
        confidence: aiJson.confidence ?? 0,
      };
    } catch (error) {
      lastError = `${model} exception: ${error}`;
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeWithGemini", `${model} threw error, trying next model: ${error}`);
      continue;
    }
  }

  throw new Error(`All Gemini models rate-limited: ${lastError}`);
}

/**
 * Analiza imagen usando OpenRouter (fallback)
 */
async function analyzeWithOpenRouter(imageInput: Buffer | string): Promise<AiAnalysisResult> {
  if (!env.OPENROUTER_API_KEY) {
    throw new Error("OpenRouter not configured");
  }

  let lastError = "";

  for (const model of OPENROUTER_MODELS) {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: buildRequestBody(model, imageInput),
    });

    if (response.status === 429) {
      lastError = `${model} rate-limited`;
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeWithOpenRouter", `${model} rate-limited, trying next model`);
      continue;
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenRouter error: ${response.status} — ${body}`);
    }

    const raw = await response.json();
    const routerParsed = openRouterResponseSchema.safeParse(raw);
    if (!routerParsed.success) {
      throw new AppError(ErrorCode.AI_ANALYSIS, 502, "Invalid OpenRouter response");
    }
    // choices.min(1) guarantees at least one element
    const content = routerParsed.data.choices[0]!.message.content;

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("AI response did not contain valid JSON");
    }

    const aiJson = JSON.parse(jsonMatch[0]);

    const VALID_SPECIES = ["perro", "gato", "otro"] as const;
    type ValidSpecies = (typeof VALID_SPECIES)[number];
    const rawSpecies = String(aiJson.species ?? "otro");
    const species: ValidSpecies = (VALID_SPECIES as readonly string[]).includes(rawSpecies)
      ? (rawSpecies as ValidSpecies)
      : "otro";

    return {
      is_real_photo: aiJson.is_real_photo ?? true,
      quality_score: aiJson.quality_score ?? 0,
      quality_issues: aiJson.quality_issues ?? [],
      species,
      breed: aiJson.breed ?? "unknown",
      colors: aiJson.colors ?? [],
      size: aiJson.size ?? "medium",
      markings: aiJson.markings ?? "",
      description: aiJson.description ?? "",
      confidence: aiJson.confidence ?? 0,
    };
  }

  throw new Error(`All OpenRouter vision models rate-limited: ${lastError}`);
}

function buildImageContent(imageInput: Buffer | string) {
  return Buffer.isBuffer(imageInput)
    ? { type: "image_url", image_url: { url: `data:image/webp;base64,${imageInput.toString("base64")}` } }
    : { type: "image_url", image_url: { url: imageInput } };
}

function buildRequestBody(model: string, imageInput: Buffer | string, stream = false, prompt: string = ANALYSIS_PROMPT) {
  return JSON.stringify({
    model,
    stream,
    messages: [
      {
        role: "user",
        content: [{ type: "text", text: prompt }, buildImageContent(imageInput)],
      },
    ],
  });
}

// Acepta buffer (base64) o URL pública — respuesta completa (no streaming)
export async function analyzeImage(imageInput: Buffer | string): Promise<AiAnalysisResult> {
  // Try Gemini first (generous free tier)
  if (env.GEMINI_API_KEY) {
    try {
      appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeImage", "Trying Gemini...");
      return await analyzeWithGemini(imageInput);
    } catch (error) {
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeImage", `Gemini failed: ${error}, falling back to OpenRouter`);
    }
  }

  // Fallback to OpenRouter
  if (env.OPENROUTER_API_KEY) {
    appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeImage", "Trying OpenRouter...");
    return await analyzeWithOpenRouter(imageInput);
  }

  throw new Error("No AI provider available");
}

// Streaming — DEPRECATED: Use analyzeImage() instead
// NOTE: Gemini streaming not implemented yet, this only works with OpenRouter
// Left here for reference if streaming needs to be re-implemented
/* 
export async function analyzeImageStream(imageInput: Buffer | string): Promise<Response> {
  if (!env.OPENROUTER_API_KEY) {
    throw new Error("Streaming requires OpenRouter");
  }

  let lastError = "";

  for (const model of OPENROUTER_MODELS) {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: buildRequestBody(model, imageInput, true),
    });

    if (response.status === 429) {
      lastError = `${model} rate-limited`;
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeImageStream", `${model} rate-limited, trying next model`);
      continue;
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenRouter error: ${response.status} — ${body}`);
    }

    return response;
  }

  throw new Error(`All vision models rate-limited: ${lastError}`);
}
*/

/**
 * Streaming con Gemini SDK — async generator, yield por cada chunk de texto
 */
async function* analyzeWithGeminiStream(imageInput: Buffer | string, prompt: string = ANALYSIS_PROMPT): AsyncGenerator<string> {
  if (!env.GEMINI_API_KEY) throw new Error("Gemini not configured");

  let imageData: string;
  let mimeType: string;

  if (Buffer.isBuffer(imageInput)) {
    imageData = imageInput.toString("base64");
    mimeType = "image/webp";
  } else {
    const res = await fetch(imageInput);
    const buffer = Buffer.from(await res.arrayBuffer());
    imageData = buffer.toString("base64");
    mimeType = res.headers.get("content-type") || "image/jpeg";
  }

  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  let lastError = "";
  let rateLimitCount = 0;

  const contents = [{
    role: "user",
    parts: [
      { text: prompt },
      { inlineData: { mimeType, data: imageData } },
    ],
  }];
  const generationConfig = { temperature: 0.4, topK: 32, topP: 1, maxOutputTokens: 2048 };

  for (const modelName of GEMINI_MODELS) {
    try {
      lastAiCallAt = Date.now();
      const model = genAI.getGenerativeModel({ model: modelName });
      const isGemma = modelName.startsWith("gemma-");

      if (isGemma) {
        // Gemma usa SentencePiece — streaming pierde espacios entre tokens. Usar generateContent.
        const result = await model.generateContent({ contents, generationConfig });
        const text = result.response.text();
        if (text) yield text;
      } else {
        const result = await model.generateContentStream({ contents, generationConfig });
        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) yield text;
        }
      }

      appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeWithGeminiStream", `✅ ${isGemma ? "Non-streaming" : "Streaming"} with ${modelName}`);
      return;
    } catch (error) {
      lastError = `${modelName}: ${error}`;
      const isRateLimit = error instanceof Error && (error.message.includes("429") || error.message.includes("Too Many Requests"));
      if (isRateLimit) rateLimitCount++;
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeWithGeminiStream", `${modelName} failed: ${error}, trying next`);
    }
  }

  if (rateLimitCount === GEMINI_MODELS.length) {
    throw new Error("Cuota diaria de Gemini agotada. Intentá de nuevo mañana o configurá OpenRouter como fallback.");
  }
  throw new Error("El servicio de IA no está disponible en este momento. Intentá de nuevo en unos minutos.");
}

/**
 * Streaming con OpenRouter (fallback) — async generator, yield por cada delta.content
 */
async function* analyzeWithOpenRouterStream(imageInput: Buffer | string, prompt: string = ANALYSIS_PROMPT): AsyncGenerator<string> {
  if (!env.OPENROUTER_API_KEY) throw new Error("OpenRouter not configured");

  let lastError = "";

  for (const model of OPENROUTER_MODELS) {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: buildRequestBody(model, imageInput, true, prompt),
    });

    if (response.status === 429) {
      lastError = `${model} rate-limited`;
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeWithOpenRouterStream", `${model} rate-limited, trying next model`);
      continue;
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenRouter error: ${response.status} — ${body}`);
    }

    appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeWithOpenRouterStream", `✅ Streaming with ${model}`);

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const payload = trimmed.slice(6);
          if (payload === "[DONE]") break;
          try {
            const parsed = JSON.parse(payload);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) yield content;
          } catch { continue; }
        }
      }
    } finally {
      reader.releaseLock();
    }

    return; // modelo exitoso
  }

  throw new Error(`All OpenRouter vision models rate-limited: ${lastError}`);
}

/**
 * Streaming principal para análisis completo (JSON) — Gemini primero, OpenRouter como fallback
 */
export async function* analyzeImageStream(imageInput: Buffer | string): AsyncGenerator<string> {
  if (env.GEMINI_API_KEY) {
    try {
      appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeImageStream", "Trying Gemini streaming...");
      yield* analyzeWithGeminiStream(imageInput);
      return;
    } catch (error) {
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeImageStream", `Gemini failed: ${error}, falling back`);
    }
  }

  if (env.OPENROUTER_API_KEY) {
    appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeImageStream", "Trying OpenRouter streaming...");
    yield* analyzeWithOpenRouterStream(imageInput);
    return;
  }

  throw new Error("No AI provider available for streaming");
}

/**
 * Streaming para validación — devuelve "INVALID" o la descripción en texto plano
 */
export async function* analyzeValidationStream(imageInput: Buffer | string): AsyncGenerator<string> {
  if (env.GEMINI_API_KEY) {
    try {
      appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeValidationStream", "Trying Gemini validation streaming...");
      yield* analyzeWithGeminiStream(imageInput, VALIDATION_PROMPT);
      return;
    } catch (error) {
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeValidationStream", `Gemini failed: ${error}, falling back`);
    }
  }

  if (env.OPENROUTER_API_KEY) {
    appLogger.info(ErrorCode.AI_ANALYSIS, "analyzeValidationStream", "Trying OpenRouter validation streaming...");
    yield* analyzeWithOpenRouterStream(imageInput, VALIDATION_PROMPT);
    return;
  }

  throw new Error("No AI provider available for validation streaming");
}

/**
 * Parsea el texto acumulado del stream en un AiAnalysisResult.
 * Llamar después de acumular todos los chunks del generator.
 */
export function parseAiResult(accumulated: string): AiAnalysisResult {
  const jsonMatch = accumulated.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("AI response did not contain valid JSON");

  const aiJson = JSON.parse(jsonMatch[0]);

  const VALID_SPECIES = ["perro", "gato", "otro"] as const;
  type ValidSpecies = (typeof VALID_SPECIES)[number];
  const rawSpecies = String(aiJson.species ?? "otro");
  const species: ValidSpecies = (VALID_SPECIES as readonly string[]).includes(rawSpecies)
    ? (rawSpecies as ValidSpecies)
    : "otro";

  return {
    is_real_photo: aiJson.is_real_photo ?? true,
    quality_score: aiJson.quality_score ?? 0,
    quality_issues: aiJson.quality_issues ?? [],
    species,
    breed: aiJson.breed ?? "unknown",
    colors: aiJson.colors ?? [],
    size: aiJson.size ?? "medium",
    markings: aiJson.markings ?? "",
    description: aiJson.description ?? "",
    confidence: aiJson.confidence ?? 0,
  };
}

// Persiste un resultado de IA ya analizado — usar cuando el análisis fue síncrono
export async function generateEmbedding(text: string): Promise<number[]> {
  if (!env.GEMINI_API_KEY) throw new Error("Gemini not configured");
  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "text-embedding-004" });
  const result = await model.embedContent(text);
  return result.embedding.values;
}

export async function saveAiFeatures(
  entityType: "lost_pet" | "sighting",
  entityId: number,
  ai: AiAnalysisResult
): Promise<void> {
  let embedding: string | null = null;
  if (ai.description) {
    try {
      const vec = await generateEmbedding(ai.description);
      embedding = JSON.stringify(vec);
    } catch {
      // Non-fatal — matching degrades to structural only
    }
  }

  await db.query(
    `INSERT INTO ai_features
      (entity_type, entity_id, quality_score, quality_issues, ai_species, ai_breed,
       ai_colors, ai_size, ai_markings, ai_description, confidence, embedding)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entityType, entityId, ai.quality_score, JSON.stringify(ai.quality_issues),
      ai.species, ai.breed, JSON.stringify(ai.colors),
      ai.size, ai.markings, ai.description, ai.confidence, embedding,
    ]
  );
}

