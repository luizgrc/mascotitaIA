import { createHash } from "crypto";
import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { checkImageQuality, processForUpload, resizeForAI } from "../services/image.service.js";
import { analyzeImageStream, parseAiResult, getAiCooldownMs } from "../services/ai.service.js";
import { saveValidation, findTokenByHash, getValidation } from "../services/validation-store.js";

export async function validateImage(c: Context) {
  const cooldown = getAiCooldownMs();
  if (cooldown > 0) {
    return c.json({
      success: false,
      error: `El analizador de IA está ocupado. Esperá ${Math.ceil(cooldown / 1000)} segundo${Math.ceil(cooldown / 1000) !== 1 ? "s" : ""} e intentá de nuevo.`,
      retry_after_ms: cooldown,
    }, 429);
  }

  const { image } = c.req.valid("form" as never);
  const file = image as File;
  const filename = file.name;

  // 1. Quality check — rápido, antes de llamar a la IA
  const buffer = Buffer.from(await file.arrayBuffer());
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

  // 2. Deduplicación por hash — si ya fue validada, devolver token existente sin llamar a la IA
  const hash = createHash("sha256").update(buffer).digest("hex");
  const existingToken = findTokenByHash(hash);

  if (existingToken) {
    const cached = getValidation(existingToken);
    return streamSSE(c, async (stream) => {
      await stream.writeSSE({
        event: "complete",
        data: JSON.stringify({ valid: true, token: existingToken, cached: true, description: cached?.description }),
      });
    });
  }

  // 3. Reducir resolución para IA (1 tile Gemini = ~260 tokens)
  const processed = await resizeForAI(buffer);

  // 4. Stream SSE — la descripción llega en tiempo real
  return streamSSE(c, async (stream) => {
    try {
      let accumulated = "";

      for await (const chunk of analyzeImageStream(processed)) {
        accumulated += chunk;
      }

      if (!accumulated.trim()) {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "Servicio de IA temporalmente no disponible. Intentá de nuevo en unos segundos." }),
        });
        return;
      }

      const result = parseAiResult(accumulated);

      if (!result.is_real_photo || result.species === "otro") {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "La imagen no es una fotografía real de un perro o gato" }),
        });
        return;
      }

      // Emitir descripción para el efecto typewriter del frontend
      await stream.writeSSE({ event: "chunk", data: result.description });

      const token = crypto.randomUUID();
      saveValidation(token, result.description, filename, hash, result.species, result.breed, result.colors, result.size);

      await stream.writeSSE({
        event: "complete",
        data: JSON.stringify({ valid: true, token }),
      });
    } catch (err) {
      await stream.writeSSE({
        event: "error",
        data: JSON.stringify({
          reason: err instanceof Error ? err.message : "Error al analizar la imagen",
        }),
      });
    }
  });
}

export async function getValidationResult(c: Context) {
  const token = c.req.param("token") ?? "";
  const result = getValidation(token);

  if (!result) {
    return c.json({ success: false, error: "Token no encontrado o expirado" }, 404);
  }

  return c.json({ success: true, ...result });
}
