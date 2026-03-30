import { z } from "zod";
import { db } from "../db/connection.js";
import type { AiAnalysisResult } from "../types/index.js";
import { AppError, ErrorCode, appLogger } from "../errors/index.js";
import { env } from "../config/env.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODELS = [
  "nvidia/nemotron-nano-12b-v2-vl:free",
  "google/gemma-3-12b-it:free",
  "google/gemma-3-4b-it:free",
];

const ANALYSIS_PROMPT = `Analizá esta imagen y respondé ÚNICAMENTE con un JSON válido con esta estructura exacta:

{
  "is_real_photo": <true SOLO si es una fotografía real de una mascota apta para un reporte de animal perdido. false si: es dibujo, caricatura, ilustración, CGI, pintura, arte digital, peluche, tatuaje, O si tiene texto de meme, chiste, frase humorística o caption que no sea informativo (números de teléfono, fechas y datos de contacto sí se permiten)>,
  "quality_score": <0-100, calidad de la imagen para identificar la mascota>,
  "quality_issues": <array de strings: "blurry", "too_dark", "no_pet_visible", "too_far" — vacío si no hay problemas>,
  "species": <OBLIGATORIO usar exactamente uno de estos tres valores: "dog" si hay un perro, "cat" si hay un gato, "other" en CUALQUIER otro caso (incluyendo si no hay animales, si hay otro animal, o si no se puede identificar)>,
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

function buildImageContent(imageInput: Buffer | string) {
  return Buffer.isBuffer(imageInput)
    ? { type: "image_url", image_url: { url: `data:image/webp;base64,${imageInput.toString("base64")}` } }
    : { type: "image_url", image_url: { url: imageInput } };
}

function buildRequestBody(model: string, imageInput: Buffer | string, stream = false) {
  return JSON.stringify({
    model,
    stream,
    messages: [
      {
        role: "user",
        content: [{ type: "text", text: ANALYSIS_PROMPT }, buildImageContent(imageInput)],
      },
    ],
  });
}

// Acepta buffer (base64) o URL pública — respuesta completa (no streaming)
export async function analyzeImage(imageInput: Buffer | string): Promise<AiAnalysisResult> {
  let lastError = "";

  for (const model of MODELS) {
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
      appLogger.warn(ErrorCode.AI_ANALYSIS, "analyzeImage", `${model} rate-limited, trying next model`);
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

    const VALID_SPECIES = ["dog", "cat", "other"] as const;
    type ValidSpecies = (typeof VALID_SPECIES)[number];
    const rawSpecies = String(aiJson.species ?? "other");
    const species: ValidSpecies = (VALID_SPECIES as readonly string[]).includes(rawSpecies)
      ? (rawSpecies as ValidSpecies)
      : "other";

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

  throw new Error(`All vision models rate-limited: ${lastError}`);
}

// Streaming — retorna el Response crudo de OpenRouter con SSE chunks
export async function analyzeImageStream(imageInput: Buffer | string): Promise<Response> {
  let lastError = "";

  for (const model of MODELS) {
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

// Persiste un resultado de IA ya analizado — usar cuando el análisis fue síncrono
export async function saveAiFeatures(
  entityType: "lost_pet" | "sighting",
  entityId: number,
  ai: AiAnalysisResult
): Promise<void> {
  await db.query(
    `INSERT INTO ai_features
      (entity_type, entity_id, quality_score, quality_issues, ai_species, ai_breed,
       ai_colors, ai_size, ai_markings, ai_description, confidence)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entityType, entityId, ai.quality_score, JSON.stringify(ai.quality_issues),
      ai.species, ai.breed, JSON.stringify(ai.colors),
      ai.size, ai.markings, ai.description, ai.confidence,
    ]
  );
}

