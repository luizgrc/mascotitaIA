#!/usr/bin/env bun
/**
 * Test para ver el formato de streaming de Gemini
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL = "gemini-2.5-flash-lite";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:streamGenerateContent?alt=sse&key=${GEMINI_API_KEY}`;

const PROMPT = "Describe brevemente esta imagen en español:";
const IMAGE_URL = "https://images.dog.ceo/breeds/retriever-golden/n02099601_3004.jpg";

console.log("🔍 Testeando formato de streaming de Gemini...\n");

// Fetch image
const imgResponse = await fetch(IMAGE_URL);
const imgBuffer = Buffer.from(await imgResponse.arrayBuffer());

const requestBody = {
  contents: [{
    parts: [
      { text: PROMPT },
      {
        inline_data: {
          mime_type: "image/jpeg",
          data: imgBuffer.toString("base64"),
        },
      },
    ],
  }],
};

const response = await fetch(API_URL, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(requestBody),
});

if (!response.ok) {
  console.error("❌ Error:", response.status, await response.text());
  process.exit(1);
}

console.log("✅ Streaming iniciado. Formato de chunks:\n");

const reader = response.body!.getReader();
const decoder = new TextDecoder();

while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  
  const chunk = decoder.decode(value, { stream: true });
  console.log("📦 CHUNK RAW:");
  console.log(chunk);
  console.log("---");
}

console.log("\n✅ Stream completo");
