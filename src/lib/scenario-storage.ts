import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { SCENARIO_STORAGE } from "../config";

export type ScenarioSql = NeonQueryFunction<false, false>;

export class ScenarioStorageUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ScenarioStorageUnavailableError";
  }
}

export function getScenarioSql(): ScenarioSql {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new ScenarioStorageUnavailableError(
      "DATABASE_URL is not configured.",
    );
  }

  return neon<false, false>(databaseUrl);
}

export async function withScenarioStorageRetry<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (
    let attempt = 0;
    attempt <= SCENARIO_STORAGE.retryAttempts;
    attempt += 1
  ) {
    try {
      return await operation();
    } catch (error) {
      if (attempt === SCENARIO_STORAGE.retryAttempts) {
        throw new ScenarioStorageUnavailableError(
          "Neon storage is unavailable after one retry.",
          { cause: error },
        );
      }

      await new Promise((resolve) =>
        setTimeout(resolve, SCENARIO_STORAGE.retryDelayMs),
      );
    }
  }

  throw new ScenarioStorageUnavailableError(
    "Neon storage is unavailable after one retry.",
  );
}

export async function initializeScenarioTable(sql: ScenarioSql) {
  await withScenarioStorageRetry(
    () =>
      sql`CREATE TABLE IF NOT EXISTS scenarios (
        id text PRIMARY KEY,
        name text NOT NULL,
        workload jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
  );
}
