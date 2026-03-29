import type { Context } from "hono";
import { getMatchesForLostPet, calculateMatches } from "../services/matching.service.js";
import { AppError, ErrorCode } from "../errors/index.js";

export async function getMatches(c: Context) {
  const lostPetId = Number(c.req.param("lostPetId"));
  
  if (isNaN(lostPetId)) {
    throw new AppError(ErrorCode.VALIDATION, 400, "Invalid lostPetId parameter");
  }
  
  const matches = await getMatchesForLostPet(lostPetId);
  return c.json({ success: true, data: matches });
}

export async function triggerMatching(c: Context) {
  const { lost_pet_id } = c.req.valid("json");
  await calculateMatches(lost_pet_id);
  const matches = await getMatchesForLostPet(lost_pet_id);
  return c.json({ success: true, data: matches });
}
