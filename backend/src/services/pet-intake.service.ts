import { checkImageQuality, processForUpload } from "./image.service.js";
import { analyzeImage } from "./ai.service.js";
import { getValidation } from "./validation-store.js";
import { AppError, ErrorCode, appLogger } from "../errors/index.js";
import type { AiAnalysisResult } from "../types/index.js";

const ALLOWED_SPECIES = ["perro", "gato"] as const;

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

  // 3. Si hay token válido, la imagen ya fue validada — no llamar a la IA
  const validation = validationToken ? getValidation(validationToken) : null;

  if (validation) {
    appLogger.info(ErrorCode.AI_ANALYSIS, "processPetIntake", "Token válido — skipping AI call");
    const ai: AiAnalysisResult = {
      is_real_photo: true,
      quality_score: 100,
      quality_issues: [],
      species: "perro",
      breed: "unknown",
      colors: [],
      size: "medium",
      markings: "",
      description: validation.description,
      confidence: 100,
    };
    return { processed, ai };
  }

  // 4. Sin token: llamar a la IA y validar
  const ai: AiAnalysisResult = await analyzeImage(processed);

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

  // 6. Retornar resultado
  return { processed, ai };
}
