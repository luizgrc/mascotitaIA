import { describe, it, expect, mock, beforeEach } from "bun:test";
import { AppError } from "../errors/index.js";

// Mock the matching service before importing the controller
const mockCalculateMatches = mock(() => Promise.resolve());
const mockGetMatchesForLostPet = mock(() => Promise.resolve([]));

mock.module("../services/matching.service.js", () => ({
  calculateMatches: mockCalculateMatches,
  getMatchesForLostPet: mockGetMatchesForLostPet,
}));

// Import controller AFTER mocking
const { getMatches, triggerMatching } = await import("./matches.controller.js");

describe("triggerMatching", () => {
  beforeEach(() => {
    mockCalculateMatches.mockClear();
    mockGetMatchesForLostPet.mockClear();
  });

  it("should use validated JSON body from c.req.valid", async () => {
    const mockContext = {
      req: {
        valid: (key: string) => {
          if (key === "json") return { lost_pet_id: 42 };
          throw new Error("Invalid key");
        },
      },
      json: (data: any, status?: number) => ({ data, status }),
    } as any;

    await triggerMatching(mockContext);
    
    // Verify calculateMatches was called with the validated lost_pet_id
    expect(mockCalculateMatches).toHaveBeenCalledWith(42);
    expect(mockGetMatchesForLostPet).toHaveBeenCalledWith(42);
  });
});

describe("getMatches", () => {
  beforeEach(() => {
    mockGetMatchesForLostPet.mockClear();
  });

  it("should throw AppError when lostPetId is NaN", async () => {
    const mockContext = {
      req: {
        param: (key: string) => "abc", // non-numeric param
      },
    } as any;

    let errorThrown = false;
    try {
      await getMatches(mockContext);
    } catch (err: any) {
      errorThrown = true;
      expect(err.code).toBe("VALIDATION");
      expect(err.status).toBe(400);
    }
    expect(errorThrown).toBe(true);
  });

  it("should accept valid numeric lostPetId", async () => {
    const mockContext = {
      req: {
        param: (key: string) => "42",
      },
      json: (data: any) => ({ data }),
    } as any;

    await getMatches(mockContext);
    
    // Verify service was called with parsed number
    expect(mockGetMatchesForLostPet).toHaveBeenCalledWith(42);
  });
});
