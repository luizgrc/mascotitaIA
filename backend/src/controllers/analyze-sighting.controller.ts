import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { checkImageQuality, resizeForAI } from "../services/image.service.js";
import { analyzeImageStream, parseAiResult, getAiCooldownMs } from "../services/ai.service.js";
import { findMatchCandidates } from "../services/matching.service.js";
import { saveValidation } from "../services/validation-store.js";

export async function analyzeSighting(c: Context) {
  const cooldown = getAiCooldownMs();
  if (cooldown > 0) {
    return c.json({
      success: false,
      error: `El analizador de IA está ocupado. Esperá ${Math.ceil(cooldown / 1000)} segundo${Math.ceil(cooldown / 1000) !== 1 ? "s" : ""} e intentá de nuevo.`,
      retry_after_ms: cooldown,
    }, 429);
  }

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

  const processed = await resizeForAI(buffer);

  return streamSSE(c, async (stream) => {
    try {
      // 2. Emitir cada chunk conforme llega de Gemini
      let accumulated = "";
      for await (const chunk of analyzeImageStream(processed)) {
        accumulated += chunk;
        await stream.writeSSE({ event: "chunk", data: JSON.stringify({ text: chunk }) });
      }

      // Parsear el JSON completo una vez terminado el stream
      const result = parseAiResult(accumulated);

      // Emitir descripción completa
      await stream.writeSSE({
        event: "description",
        data: JSON.stringify({ chunk: result.description }),
      });

      // 3. Validaciones
      if (!result.is_real_photo) {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "La imagen debe ser una fotografía real, no un dibujo o ilustración" }),
        });
        return;
      }

      if (!result.species || result.species === "otro") {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "La imagen no parece contener un perro o gato" }),
        });
        return;
      }

      // 4. Buscar coincidencias en BD y emitirlas
      const candidates = await findMatchCandidates(result);

      for (let i = 0; i < candidates.length; i++) {
        await stream.writeSSE({
          event: "match",
          data: JSON.stringify({ rank: i + 1, ...candidates[i] }),
        });
      }

      // 5. Guardar token en validation-store y emitir
      const validationToken = crypto.randomUUID();
      saveValidation(validationToken, result.description, (image as File).name, "");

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
