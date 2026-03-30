import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { checkImageQuality, processForUpload } from "../services/image.service.js";
import { analyzeImageStream } from "../services/ai.service.js";
import { findMatchCandidates } from "../services/matching.service.js";
import { createToken } from "../services/validation-token.service.js";
import type { AiAnalysisResult } from "../types/index.js";

export async function analyzeSighting(c: Context) {
  const { image } = c.req.valid("form" as never);

  // 1. Quality check local — barato, antes de llamar a la IA
  const buffer = Buffer.from(await (image as File).arrayBuffer());
  const quality = await checkImageQuality(buffer);

  if (!quality.valid) {
    return c.json(
      {
        success: false,
        error: "La calidad de la imagen es demasiado baja",
        quality_score: quality.score,
        quality_issues: quality.issues,
      },
      422
    );
  }

  const processed = await processForUpload(buffer);

  return streamSSE(c, async (stream) => {
    try {
      const aiResponse = await analyzeImageStream(processed);

      if (!aiResponse.body) {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "No response body from AI service" }),
        });
        return;
      }

      const reader = aiResponse.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";
      let lastDescriptionLength = 0;

      // 2. Consumir stream de IA y emitir tokens de descripción en tiempo real
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const rawChunk = decoder.decode(value, { stream: true });

        for (const line of rawChunk.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const payload = trimmed.slice(6);
          if (payload === "[DONE]") continue;

          try {
            const parsed = JSON.parse(payload);
            const token = parsed.choices?.[0]?.delta?.content ?? "";
            if (!token) continue;

            accumulated += token;

            // Emitir chunks de descripción a medida que llegan
            const descMatch = accumulated.match(/"description"\s*:\s*"((?:[^"\\]|\\.)*)(?:"|$)/);
            if (descMatch && descMatch[1]) {
              const fullDesc = descMatch[1]
                .replace(/\\"/g, '"')
                .replace(/\\n/g, "\n")
                .replace(/\\t/g, "\t");

              if (fullDesc.length > lastDescriptionLength) {
                const newChunk = fullDesc.slice(lastDescriptionLength);
                lastDescriptionLength = fullDesc.length;
                await stream.writeSSE({
                  event: "description",
                  data: JSON.stringify({ chunk: newChunk }),
                });
              }
            }
          } catch {
            // Chunk malformado — ignorar
          }
        }
      }

      // 3. Parsear JSON completo acumulado
      const jsonMatch = accumulated.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "AI response did not contain valid JSON" }),
        });
        return;
      }

      const raw = JSON.parse(jsonMatch[0]) as Partial<AiAnalysisResult>;

      if (!raw.is_real_photo) {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "La imagen debe ser una fotografía real, no un dibujo o ilustración" }),
        });
        return;
      }

      if (!raw.species || raw.species === "other") {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "La imagen no parece contener un perro o gato" }),
        });
        return;
      }

      const result: AiAnalysisResult = {
        is_real_photo: raw.is_real_photo,
        quality_score: raw.quality_score ?? 0,
        quality_issues: raw.quality_issues ?? [],
        species: raw.species,
        breed: raw.breed ?? "unknown",
        colors: raw.colors ?? [],
        size: raw.size ?? "medium",
        markings: raw.markings ?? "",
        description: raw.description ?? "",
        confidence: raw.confidence ?? 0,
      };

      // 4. Buscar coincidencias en BD y emitirlas
      const candidates = await findMatchCandidates(result);

      for (let i = 0; i < candidates.length; i++) {
        await stream.writeSSE({
          event: "match",
          data: JSON.stringify({ rank: i + 1, ...candidates[i] }),
        });
      }

      // 5. Emitir token de validación — el frontend lo usa en POST /api/sightings si el usuario decide guardar
      const validationToken = createToken(result);

      await stream.writeSSE({
        event: "complete",
        data: JSON.stringify({
          token: validationToken,
          species: result.species,
          breed: result.breed,
          colors: result.colors,
          size: result.size,
          description: result.description,
          confidence: result.confidence,
          matches_found: candidates.length,
        }),
      });
    } catch (err) {
      await stream.writeSSE({
        event: "error",
        data: JSON.stringify({
          reason: err instanceof Error ? err.message : "Unknown error",
        }),
      });
    }
  });
}
