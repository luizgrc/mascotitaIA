import type { Context } from "hono";
import { getMatchesForLostPet } from "../services/matching.service.js";
import { AppError, ErrorCode } from "../errors/index.js";

export async function getMatches(c: Context) {
  const lostPetId = Number(c.req.param("lostPetId"));

  if (isNaN(lostPetId)) {
    throw new AppError(ErrorCode.VALIDATION, 400, "Invalid lostPetId parameter");
  }

  const matches = await getMatchesForLostPet(lostPetId);
  return c.json({ success: true, data: matches });
}
