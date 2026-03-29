import { db } from "../db/connection.js";
import type { AiAnalysisResult } from "../types/index.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODELS = [
  "nvidia/nemotron-nano-12b-v2-vl:free",
  "google/gemma-3-12b-it:free",
  "google/gemma-3-4b-it:free",
];

const ANALYSIS_PROMPT = `Analizá esta imagen de una mascota y respondé ÚNICAMENTE con un JSON válido con esta estructura exacta:

{
  "quality_score": <0-100, calidad de la imagen para identificar la mascota>,
  "quality_issues": <array de strings: "blurry", "too_dark", "no_pet_visible", "too_far" — vacío si no hay problemas>,
  "species": <"dog" | "cat" | "other">,
  "breed": <raza estimada o "unknown">,
  "colors": <array de colores principales, ej: ["dorado", "blanco"]>,
  "size": <"small" | "medium" | "large">,
  "markings": <descripción de marcas distintivas, collar, cicatrices — string vacío si no hay>,
  "description": <descripción completa de 2-3 oraciones para ayudar a identificar a la mascota>,
  "confidence": <0-100, qué tan seguro estás de tu análisis>
}

No agregues texto antes ni después del JSON.`;

// Acepta buffer (base64) o URL pública
export async function analyzeImage(imageInput: Buffer | string): Promise<AiAnalysisResult> {
  const imageContent =
    Buffer.isBuffer(imageInput)
      ? { type: "image_url", image_url: { url: `data:image/webp;base64,${imageInput.toString("base64")}` } }
      : { type: "image_url", image_url: { url: imageInput } };

  let lastError = "";

  for (const model of MODELS) {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: ANALYSIS_PROMPT },
              imageContent,
            ],
          },
        ],
      }),
    });

    if (response.status === 429) {
      lastError = `${model} rate-limited`;
      console.warn(`[AI] ${lastError}, trying next model...`);
      continue;
    }

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`OpenRouter error: ${response.status} — ${body}`);
    }

    const data = await response.json() as any;
    const content = data.choices?.[0]?.message?.content ?? "";

    console.log("[AI] raw response:", content);

    // Extraer JSON de la respuesta (por si el modelo agrega texto extra)
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("AI response did not contain valid JSON");
    }

    const parsed = JSON.parse(jsonMatch[0]);

    return {
      quality_score: parsed.quality_score ?? 0,
      quality_issues: parsed.quality_issues ?? [],
      species: parsed.species ?? "other",
      breed: parsed.breed ?? "unknown",
      colors: parsed.colors ?? [],
      size: parsed.size ?? "medium",
      markings: parsed.markings ?? "",
      description: parsed.description ?? "",
      confidence: parsed.confidence ?? 0,
    };
  }

  throw new Error(`All vision models rate-limited: ${lastError}`);
}

// Analiza una imagen y persiste los features en ai_features — función compartida
export async function analyzeAndSaveFeatures(
  entityType: "lost_pet" | "sighting",
  entityId: number,
  imageBuffer: Buffer
): Promise<AiAnalysisResult> {
  const ai = await analyzeImage(imageBuffer);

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

  return ai;
}
