import { neon } from "@neondatabase/serverless";
import { existsSync } from "node:fs";
import { WORKLOAD_PRESETS } from "../src/lib/presets.ts";

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set before seeding scenarios.");
}

const sql = neon(databaseUrl);
await sql`CREATE TABLE IF NOT EXISTS scenarios (
  id text PRIMARY KEY,
  name text NOT NULL,
  workload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
)`;

const seedIds = {
  "college-erp": "ab3500000001",
  "food-delivery": "ab3500000002",
};

for (const preset of WORKLOAD_PRESETS) {
  const id = seedIds[preset.id];
  if (!id) {
    continue;
  }

  await sql`INSERT INTO scenarios (id, name, workload)
    VALUES (${id}, ${preset.label}, ${JSON.stringify(preset.workload)}::jsonb)
    ON CONFLICT (id) DO UPDATE
    SET name = EXCLUDED.name, workload = EXCLUDED.workload`;
}

console.log("Seeded the College ERP and Food delivery sample scenarios.");
