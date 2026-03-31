import sharp from "sharp";

export interface QualityCheckResult {
  valid: boolean;
  score: number;         // 0-100
  issues: string[];
}

// Verifica calidad mínima de la imagen antes de procesarla
export async function checkImageQuality(buffer: Buffer): Promise<QualityCheckResult> {
  const issues: string[] = [];
  let score = 100;

  const metadata = await sharp(buffer).metadata();

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;

  if (width < 300 || height < 300) {
    issues.push("too_small");
    score -= 40;
  }

  if (buffer.byteLength < 20 * 1024) {
    issues.push("too_low_quality");
    score -= 30;
  }

  const clampedScore = Math.max(0, score);

  return {
    valid: clampedScore >= 50,
    score: clampedScore,
    issues,
  };
}

// Redimensiona y convierte a WebP para subir a R2
export async function processForUpload(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .resize(800, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
}

// Versión reducida exclusivamente para análisis IA — 1 tile en Gemini (≤768px = ~260 tokens)
export async function resizeForAI(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .resize(512, 512, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
}
