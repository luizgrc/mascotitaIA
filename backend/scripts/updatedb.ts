import { createConnection } from "mysql2/promise";
import { readFileSync } from "fs";
import { resolve } from "path";

const {
  DB_HOST = "localhost",
  DB_PORT = "3306",
  DB_USER,
  DB_PASSWORD,
  DB_NAME = "mascotita",
} = process.env;

if (!DB_USER || !DB_PASSWORD) {
  console.error("❌ DB_USER y DB_PASSWORD son requeridos en .env");
  process.exit(1);
}

console.log(`🗑️  Dropping database '${DB_NAME}'...`);

const conn = await createConnection({
  host: DB_HOST,
  port: Number(DB_PORT),
  user: DB_USER,
  password: DB_PASSWORD,
  multipleStatements: true,
});

await conn.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\``);

console.log("📦 Recreando schema...");
const schema = readFileSync(resolve(import.meta.dir, "../src/db/schema.sql"), "utf-8");
await conn.query(schema);

await conn.end();
console.log("✅ Base de datos reseteada correctamente.");
