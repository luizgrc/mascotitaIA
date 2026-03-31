#!/usr/bin/env bun
/**
 * Script para listar modelos disponibles en Gemini
 */

import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.error("❌ GEMINI_API_KEY no está configurado");
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(apiKey);

console.log("📋 Listando modelos disponibles...\n");

try {
  const models = await genAI.listModels();
  
  console.log("✅ Modelos con soporte de visión:\n");
  for await (const model of models) {
    const supportsVision = model.supportedGenerationMethods?.includes("generateContent");
    const supportsImages = model.mimeTypes?.some(mime => mime.startsWith("image/"));
    
    if (supportsVision && supportsImages) {
      console.log(`  • ${model.name}`);
      console.log(`    Display: ${model.displayName}`);
      console.log(`    MIME: ${model.mimeTypes?.join(", ")}`);
      console.log();
    }
  }
} catch (error) {
  console.error("❌ Error:", error);
  process.exit(1);
}
