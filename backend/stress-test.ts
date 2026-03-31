#!/usr/bin/env bun
/**
 * Script de stress test para verificar el fallback de modelos
 * Simula múltiples requests concurrentes para ver cómo se comporta el sistema
 * 
 * Uso: bun run stress-test.ts [concurrent_requests]
 */

import { analyzeImage } from "./src/services/ai.service";

const CONCURRENT_REQUESTS = parseInt(process.argv[2] || "5");
const TEST_IMAGES = [
  "https://images.dog.ceo/breeds/retriever-golden/n02099601_3004.jpg",
  "https://images.dog.ceo/breeds/husky/n02110185_10273.jpg",
  "https://images.dog.ceo/breeds/beagle/n02088364_11136.jpg",
];

console.log(`🧪 Iniciando stress test con ${CONCURRENT_REQUESTS} requests concurrentes\n`);

const results = {
  success: 0,
  failed: 0,
  totalTime: 0,
  errors: [] as string[],
};

async function testRequest(id: number) {
  const imageUrl = TEST_IMAGES[id % TEST_IMAGES.length]!;
  const startTime = Date.now();

  try {
    const result = await analyzeImage(imageUrl);
    const duration = Date.now() - startTime;
    results.success++;
    results.totalTime += duration;
    console.log(`✅ Request ${id + 1}: ${result.breed} (${duration}ms)`);
  } catch (error) {
    results.failed++;
    const errorMsg = String(error);
    results.errors.push(errorMsg);
    console.log(`❌ Request ${id + 1}: ${errorMsg}`);
  }
}

const requests = Array.from({ length: CONCURRENT_REQUESTS }, (_, i) => testRequest(i));

console.time("Total time");
await Promise.all(requests);
console.timeEnd("Total time");

console.log("\n📊 Resultados:");
console.log(`  ✅ Exitosos: ${results.success}/${CONCURRENT_REQUESTS}`);
console.log(`  ❌ Fallidos: ${results.failed}/${CONCURRENT_REQUESTS}`);
console.log(`  ⏱️  Tiempo promedio: ${Math.round(results.totalTime / results.success)}ms`);

if (results.errors.length > 0) {
  console.log("\n⚠️  Errores:");
  const errorCounts = results.errors.reduce((acc, err) => {
    const key = err.includes("rate-limited") ? "Rate Limited" : "Other Error";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  Object.entries(errorCounts).forEach(([error, count]) => {
    console.log(`  • ${error}: ${count}`);
  });
}

console.log("\n💡 Conclusión:");
if (results.success === CONCURRENT_REQUESTS) {
  console.log("  ✅ Sistema funcionando perfectamente con fallback");
} else if (results.success >= CONCURRENT_REQUESTS * 0.8) {
  console.log("  ⚠️  Algunos rate limits, pero el fallback está funcionando");
} else {
  console.log("  ❌ Múltiples fallos - considera agregar más API keys o reducir carga");
}

process.exit(results.failed > 0 ? 1 : 0);
