import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { checkImageQuality, processForUpload } from "../services/image.service.js";
import { analyzeImageStream } from "../services/ai.service.js";
import { createToken } from "../services/validation-token.service.js";
import type { AiAnalysisResult } from "../types/index.js";

export async function validateImage(c: Context) {
  const { image } = c.req.valid("form" as never);

  // 1. Quality check — rápido, antes de llamar a la IA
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

  // 2. Procesar imagen
  const processed = await processForUpload(buffer);

  // 3. Iniciar stream SSE hacia el cliente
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
      let speciesEmitted = false;
      let lastDescriptionLength = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const rawChunk = decoder.decode(value, { stream: true });

        // OpenRouter SSE: cada línea es "data: {...}" o "data: [DONE]"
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

            // Emitir especie apenas esté disponible
            if (!speciesEmitted) {
              const match = accumulated.match(/"species"\s*:\s*"([^"]+)"/);
              if (match) {
                speciesEmitted = true;
                await stream.writeSSE({
                  event: "species",
                  data: JSON.stringify({ species: match[1] }),
                });
              }
            }

            // Emitir chunks de descripción incrementalmente
            // Regex captura todo el contenido disponible hasta la comilla de cierre (o fin de string)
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

      // Parsear JSON completo acumulado
      const jsonMatch = accumulated.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason: "AI response did not contain valid JSON" }),
        });
        return;
      }

      const raw = JSON.parse(jsonMatch[0]) as Partial<AiAnalysisResult>;
      const isRealPhoto = raw.is_real_photo ?? true;
      const result: AiAnalysisResult = {
        is_real_photo: isRealPhoto,
        quality_score: raw.quality_score ?? 0,
        quality_issues: raw.quality_issues ?? [],
        species: raw.species ?? "other",
        breed: raw.breed ?? "unknown",
        colors: raw.colors ?? [],
        size: raw.size ?? "medium",
        markings: raw.markings ?? "",
        description: raw.description ?? "",
        confidence: raw.confidence ?? 0,
      };

      // Si es caricatura/ilustración, invalidar aunque la especie sea dog/cat
      const valid = isRealPhoto && result.species !== "other";

      if (!valid) {
        const reason = !isRealPhoto
          ? "La imagen debe ser una fotografía real, no un dibujo, caricatura o ilustración"
          : "La imagen no parece contener un perro o gato";
        await stream.writeSSE({
          event: "error",
          data: JSON.stringify({ reason }),
        });
        return;
      }

      const validationToken = createToken(result);

      await stream.writeSSE({
        event: "complete",
        data: JSON.stringify({
          valid: true,
          token: validationToken,
          species: result.species,
          breed: result.breed,
          confidence: result.confidence,
          description: result.description,
        }),
      });
    } catch (err) {
      await stream.writeSSE({
        event: "error",
        data: JSON.stringify({
          reason: err instanceof Error ? err.message : "Unknown AI error",
        }),
      });
    }
  });
}
