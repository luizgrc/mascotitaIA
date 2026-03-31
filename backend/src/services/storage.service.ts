import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { FetchHttpHandler } from "@smithy/fetch-http-handler";
import { env } from "../config/env";

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  },
  requestHandler: new FetchHttpHandler(),
});

export async function uploadImage(
  buffer: Buffer,
  key: string
): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: env.R2_BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: "image/webp",
    })
  );

  return `${env.R2_PUBLIC_URL}/${key}`;
}

export function generateImageKey(
  type: "lost-pet" | "sighting",
  id: number | string
): string {
  const timestamp = Date.now();
  return `${type}/${id}-${timestamp}.webp`;
}
