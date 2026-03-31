#!/usr/bin/env bun
/**
 * Script de prueba para verificar que Gemini está funcionando
 * Uso: bun run test-gemini.ts <URL_IMAGEN>
 */

import { analyzeImage } from "./src/services/ai.service";

const imageUrl = process.argv[2];

if (!imageUrl) {
  console.error("❌ Uso: bun run test-gemini.ts <URL_IMAGEN>");
  console.error("Ejemplo: bun run test-gemini.ts https://ejemplo.com/perro.jpg");
  process.exit(1);
}

console.log(`🔍 Analizando imagen: ${imageUrl}\n`);

try {
  const result = await analyzeImage(imageUrl);
  console.log("✅ Análisis exitoso:\n");
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error("❌ Error:", error);
  process.exit(1);
}
