import { describe, it, expect, mock, beforeEach } from "bun:test";

// Mock the db module before importing the service
const mockQuery = mock(() => Promise.resolve([[]]));

mock.module("../db/connection.js", () => ({
  db: { query: mockQuery },
}));

// Import after mock is set up
const { insertSighting, getActiveSightings } = await import("./sightings.service.js");

describe("sightings.service", () => {
  beforeEach(() => {
    mockQuery.mockClear();
  });

  describe("insertSighting", () => {
    it("should return the insertId from the DB result", async () => {
      mockQuery.mockResolvedValueOnce([{ insertId: 15, affectedRows: 1 }]);

      const id = await insertSighting({
        reporter_name: "Juan",
        reporter_phone: "1155551234",
        species: "dog",
        breed: "beagle",
        color_primary: "brown",
        color_secondary: "white",
        size: "medium",
        description: "Lost near the park",
        seen_lat: -34.6,
        seen_lng: -58.4,
        seen_area: "Caballito",
        image_url: "https://cdn.example.com/sighting.jpg",
      });

      expect(id).toBe(15);
      expect(mockQuery).toHaveBeenCalledTimes(1);
    });

    it("should call db.query with INSERT INTO sightings", async () => {
      mockQuery.mockResolvedValueOnce([{ insertId: 3, affectedRows: 1 }]);

      await insertSighting({
        reporter_name: null,
        reporter_phone: null,
        species: "cat",
        breed: null,
        color_primary: "orange",
        color_secondary: null,
        size: "small",
        description: null,
        seen_lat: null,
        seen_lng: null,
        seen_area: null,
        image_url: "https://cdn.example.com/cat-sighting.jpg",
      });

      const [sql] = mockQuery.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain("INSERT INTO sightings");
    });
  });

  describe("getActiveSightings", () => {
    it("should return an array of SightingRow", async () => {
      const fakeSightings = [
        { id: 1, species: "dog", seen_area: "Palermo" },
        { id: 2, species: "cat", seen_area: "Recoleta" },
      ];
      mockQuery.mockResolvedValueOnce([fakeSightings]);

      const result = await getActiveSightings(50, 0);

      expect(result).toEqual(fakeSightings);
      expect(mockQuery).toHaveBeenCalledTimes(1);
    });

    it("should pass limit and offset to the query", async () => {
      mockQuery.mockResolvedValueOnce([[{ id: 5 }]]);

      await getActiveSightings(20, 40);

      const [sql, params] = mockQuery.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain("LIMIT");
      expect(params).toContain(20);
      expect(params).toContain(40);
    });

    it("should return an empty array when no sightings", async () => {
      mockQuery.mockResolvedValueOnce([[]]);

      const result = await getActiveSightings(50, 0);

      expect(result).toEqual([]);
    });
  });
});
