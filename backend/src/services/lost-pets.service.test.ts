import { describe, it, expect, mock, beforeEach } from "bun:test";

// Mock the db module before importing the service
const mockQuery = mock(() => Promise.resolve([[]]));

mock.module("../db/connection.js", () => ({
  db: { query: mockQuery },
}));

// Import after mock is set up
const { insertLostPet, getActiveLostPets, getLostPetById } = await import("./lost-pets.service.js");

describe("lost-pets.service", () => {
  beforeEach(() => {
    mockQuery.mockClear();
  });

  describe("insertLostPet", () => {
    it("should return the insertId from the DB result", async () => {
      mockQuery.mockResolvedValueOnce([{ insertId: 42, affectedRows: 1 }]);

      const id = await insertLostPet({
        user_id: 1,
        name: "Firulais",
        species: "dog",
        breed: "labrador",
        color_primary: "black",
        color_secondary: null,
        size: "large",
        age_estimate: "2 years",
        description: "Very friendly",
        last_seen_lat: -34.6,
        last_seen_lng: -58.4,
        last_seen_area: "Palermo",
        image_url: "https://cdn.example.com/img.jpg",
      });

      expect(id).toBe(42);
      expect(mockQuery).toHaveBeenCalledTimes(1);
    });

    it("should call db.query with INSERT INTO lost_pets", async () => {
      mockQuery.mockResolvedValueOnce([{ insertId: 7, affectedRows: 1 }]);

      await insertLostPet({
        user_id: 2,
        name: null,
        species: "cat",
        breed: null,
        color_primary: "white",
        color_secondary: null,
        size: "small",
        age_estimate: null,
        description: null,
        last_seen_lat: null,
        last_seen_lng: null,
        last_seen_area: null,
        image_url: "https://cdn.example.com/cat.jpg",
      });

      const [sql] = mockQuery.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain("INSERT INTO lost_pets");
    });
  });

  describe("getActiveLostPets", () => {
    it("should return an array of LostPetRow", async () => {
      const fakePets = [
        { id: 1, name: "Rex", species: "dog", status: "active" },
        { id: 2, name: "Luna", species: "cat", status: "active" },
      ];
      mockQuery.mockResolvedValueOnce([fakePets]);

      const result = await getActiveLostPets(50, 0);

      expect(result).toEqual(fakePets);
      expect(mockQuery).toHaveBeenCalledTimes(1);
    });

    it("should pass limit and offset to the query", async () => {
      mockQuery.mockResolvedValueOnce([[{ id: 3, name: "Bola" }]]);

      await getActiveLostPets(10, 20);

      const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain("LIMIT");
      expect(params).toContain(10);
      expect(params).toContain(20);
    });

    it("should return an empty array when no active pets", async () => {
      mockQuery.mockResolvedValueOnce([[]]);

      const result = await getActiveLostPets(50, 0);

      expect(result).toEqual([]);
    });
  });

  describe("getLostPetById", () => {
    it("should return the row when found", async () => {
      const fakePet = { id: 5, name: "Coco", species: "dog" };
      mockQuery.mockResolvedValueOnce([[fakePet]]);

      const result = await getLostPetById(5);

      expect(result).toEqual(fakePet);
    });

    it("should return null when not found", async () => {
      mockQuery.mockResolvedValueOnce([[]]);

      const result = await getLostPetById(999);

      expect(result).toBeNull();
    });

    it("should query by id", async () => {
      mockQuery.mockResolvedValueOnce([[{ id: 3 }]]);

      await getLostPetById(3);

      const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain("WHERE");
      expect(params).toContain(3);
    });
  });
});
