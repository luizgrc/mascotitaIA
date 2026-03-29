import { checkImageQuality, processForUpload } from "./image.service.js";
import { analyzeImage } from "./ai.service.js";
import { consumeToken } from "./validation-token.service.js";
import { AppError, ErrorCode, appLogger } from "../errors/index.js";
import type { AiAnalysisResult } from "../types/index.js";

const ALLOWED_SPECIES = ["dog", "cat"] as const;

export interface PetIntakeResult {
  processed: Buffer;
  ai: AiAnalysisResult;
}

export async function processPetIntake(
  image: File,
  validationToken?: string
): Promise<PetIntakeResult> {
  // 1. Quality check — barato, local
  const buffer = Buffer.from(await image.arrayBuffer());
  const quality = await checkImageQuality(buffer);

  if (!quality.valid) {
    throw new AppError(
      ErrorCode.IMAGE_QUALITY,
      422,
      `La calidad de la imagen es demasiado baja (score: ${quality.score}, issues: ${quality.issues.join(", ")})`
    );
  }

  // 2. Procesar imagen para upload
  const processed = await processForUpload(buffer);

  // 3. Consumir token previo si existe — si no, llamar a la IA (más lento)
  let ai: AiAnalysisResult | null = validationToken
    ? consumeToken(validationToken)
    : null;

  if (!ai) {
    ai = await analyzeImage(processed);

    // 4. Validar que sea foto real
    if (!ai.is_real_photo) {
      appLogger.warn(
        ErrorCode.IMAGE_NOT_REAL,
        "processPetIntake",
        `cartoon/illustration detected (confidence: ${ai.confidence})`
      );
      throw new AppError(
        ErrorCode.IMAGE_NOT_REAL,
        422,
        "La imagen debe ser una fotografía real, no un dibujo, caricatura o ilustración"
      );
    }

    // 5. Validar especie
    if (!ALLOWED_SPECIES.includes(ai.species as (typeof ALLOWED_SPECIES)[number])) {
      appLogger.warn(
        ErrorCode.IMAGE_NOT_PET,
        "processPetIntake",
        `species detected: ${ai.species} (confidence: ${ai.confidence})`
      );
      throw new AppError(
        ErrorCode.IMAGE_NOT_PET,
        422,
        "La imagen no parece contener un perro o gato"
      );
    }
  }

  // 6. Retornar resultado
  return { processed, ai };
}
