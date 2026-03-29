import type { Context } from "hono";
import { getMatchesForLostPet, calculateMatches } from "../services/matching.service.js";

export async function getMatches(c: Context) {
  const lostPetId = Number(c.req.param("lostPetId"));
  const matches = await getMatchesForLostPet(lostPetId);
  return c.json({ success: true, data: matches });
}

export async function triggerMatching(c: Context) {
  const { lost_pet_id } = await c.req.json<{ lost_pet_id: number }>();
  if (!lost_pet_id) {
    return c.json({ success: false, error: "lost_pet_id is required" }, 400);
  }
  await calculateMatches(lost_pet_id);
  const matches = await getMatchesForLostPet(lost_pet_id);
  return c.json({ success: true, data: matches });
}
