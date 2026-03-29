import { describe, it, expect } from "bun:test";
import { paginationSchema, calculateMatchesSchema } from "./index.js";

describe("paginationSchema", () => {
  it("should parse valid limit and offset", () => {
    const result = paginationSchema.safeParse({ limit: "10", offset: "5" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(10);
      expect(result.data.offset).toBe(5);
    }
  });

  it("should use defaults when not provided", () => {
    const result = paginationSchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.limit).toBe(50);
      expect(result.data.offset).toBe(0);
    }
  });

  it("should reject limit > 100", () => {
    const result = paginationSchema.safeParse({ limit: "101" });
    expect(result.success).toBe(false);
  });

  it("should reject negative offset", () => {
    const result = paginationSchema.safeParse({ offset: "-1" });
    expect(result.success).toBe(false);
  });
});

describe("calculateMatchesSchema", () => {
  it("should parse valid lost_pet_id", () => {
    const result = calculateMatchesSchema.safeParse({ lost_pet_id: 42 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.lost_pet_id).toBe(42);
    }
  });

  it("should reject missing lost_pet_id", () => {
    const result = calculateMatchesSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it("should reject negative lost_pet_id", () => {
    const result = calculateMatchesSchema.safeParse({ lost_pet_id: -1 });
    expect(result.success).toBe(false);
  });

  it("should reject non-integer lost_pet_id", () => {
    const result = calculateMatchesSchema.safeParse({ lost_pet_id: 3.14 });
    expect(result.success).toBe(false);
  });
});
