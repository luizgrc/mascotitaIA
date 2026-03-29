import { describe, it, expect, mock, beforeEach } from "bun:test";
import { AppError, ErrorCode } from "../errors/index.js";

// Mock modules before importing the service under test
mock.module("../services/image.service.js", () => ({
  checkImageQuality: mock(() =>
    Promise.resolve({ valid: true, score: 80, issues: [] })
  ),
  processForUpload: mock(() => Promise.resolve(Buffer.from("processed"))),
}));

mock.module("../services/ai.service.js", () => ({
  analyzeImage: mock(() =>
    Promise.resolve({
      is_real_photo: true,
      quality_score: 80,
      quality_issues: [],
      species: "dog",
      breed: "labrador",
      colors: ["yellow"],
      size: "large",
      markings: "",
      description: "A yellow labrador",
      confidence: 90,
    })
  ),
}));

mock.module("../services/validation-token.service.js", () => ({
  consumeToken: mock(() => null),
}));

const { processPetIntake } = await import("./pet-intake.service.js");
const imageService = await import("../services/image.service.js");
const aiService = await import("../services/ai.service.js");

function makeFakeFile(content = "fake-image-data"): File {
  return new File([content], "test.jpg", { type: "image/jpeg" });
}

describe("processPetIntake", () => {
  beforeEach(() => {
    // Reset mocks to defaults before each test
    (imageService.checkImageQuality as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve({ valid: true, score: 80, issues: [] })
    );
    (imageService.processForUpload as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve(Buffer.from("processed"))
    );
    (aiService.analyzeImage as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve({
        is_real_photo: true,
        quality_score: 80,
        quality_issues: [],
        species: "dog",
        breed: "labrador",
        colors: ["yellow"],
        size: "large",
        markings: "",
        description: "A yellow labrador",
        confidence: 90,
      })
    );
  });

  it("lanza AppError si is_real_photo es false", async () => {
    (aiService.analyzeImage as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve({
        is_real_photo: false,
        quality_score: 70,
        quality_issues: [],
        species: "dog",
        breed: "unknown",
        colors: [],
        size: "medium",
        markings: "",
        description: "A cartoon dog",
        confidence: 50,
      })
    );

    const file = makeFakeFile();
    await expect(processPetIntake(file)).rejects.toBeInstanceOf(AppError);
  });

  it("lanza AppError si la especie detectada no es dog ni cat", async () => {
    (aiService.analyzeImage as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve({
        is_real_photo: true,
        quality_score: 80,
        quality_issues: [],
        species: "other",
        breed: "unknown",
        colors: ["gray"],
        size: "small",
        markings: "",
        description: "A parrot",
        confidence: 85,
      })
    );

    const file = makeFakeFile();
    await expect(processPetIntake(file)).rejects.toBeInstanceOf(AppError);
  });

  it("retorna { processed, ai } en caso exitoso", async () => {
    const file = makeFakeFile();
    const result = await processPetIntake(file);

    expect(result).toHaveProperty("processed");
    expect(result).toHaveProperty("ai");
    expect(result.ai.is_real_photo).toBe(true);
    expect(["dog", "cat"]).toContain(result.ai.species);
    expect(Buffer.isBuffer(result.processed)).toBe(true);
  });

  it("lanza AppError con código IMAGE_NOT_REAL cuando is_real_photo es false", async () => {
    (aiService.analyzeImage as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve({
        is_real_photo: false,
        quality_score: 70,
        quality_issues: [],
        species: "dog",
        breed: "unknown",
        colors: [],
        size: "medium",
        markings: "",
        description: "A drawn dog",
        confidence: 60,
      })
    );

    const file = makeFakeFile();
    try {
      await processPetIntake(file);
      throw new Error("Expected AppError but none thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe(ErrorCode.IMAGE_NOT_REAL);
    }
  });

  it("lanza AppError con código IMAGE_NOT_PET cuando especie no es válida", async () => {
    (aiService.analyzeImage as ReturnType<typeof mock>).mockImplementation(() =>
      Promise.resolve({
        is_real_photo: true,
        quality_score: 80,
        quality_issues: [],
        species: "other",
        breed: "unknown",
        colors: [],
        size: "medium",
        markings: "",
        description: "A bird",
        confidence: 75,
      })
    );

    const file = makeFakeFile();
    try {
      await processPetIntake(file);
      throw new Error("Expected AppError but none thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe(ErrorCode.IMAGE_NOT_PET);
    }
  });
});
