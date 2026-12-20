import { neon } from "@neondatabase/serverless";
import { readFile } from "node:fs/promises";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set before running the migration.");
}

const sql = neon(databaseUrl);
const migration = await readFile(
  new URL("./migrate.sql", import.meta.url),
  "utf8",
);

await sql.query(migration);
console.log("Scenario table migration applied.");
