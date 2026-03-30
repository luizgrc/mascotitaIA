import { db } from "../src/db/connection.js";

await db.query("SET FOREIGN_KEY_CHECKS = 0");
await db.query("TRUNCATE TABLE matches");
await db.query("TRUNCATE TABLE ai_features");
await db.query("TRUNCATE TABLE sightings");
await db.query("TRUNCATE TABLE lost_pets");
await db.query("SET FOREIGN_KEY_CHECKS = 1");

console.log("BD limpia — todas las tablas truncadas");
process.exit(0);
