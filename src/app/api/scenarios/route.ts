import { randomUUID } from "node:crypto";
import {
  createdScenarioResponseSchema,
  createScenarioSchema,
} from "../../../lib/schemas";
import {
  getScenarioSql,
  initializeScenarioTable,
  ScenarioStorageUnavailableError,
  withScenarioStorageRetry,
} from "../../../lib/scenario-storage";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must contain valid JSON." },
      { status: 400 },
    );
  }

  const parsed = createScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        error: "Scenario input is invalid.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join(".") || "scenario",
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const id = randomUUID().replaceAll("-", "").slice(0, 12);
  const name = parsed.data.name ?? parsed.data.workload.name;
  const workload = parsed.data.workload;

  try {
    const sql = getScenarioSql();
    await initializeScenarioTable(sql);
    const rows = await withScenarioStorageRetry(
      () =>
        sql`INSERT INTO scenarios (id, name, workload)
          VALUES (${id}, ${name}, ${JSON.stringify(workload)}::jsonb)
          ON CONFLICT (id) DO UPDATE
          SET name = EXCLUDED.name, workload = EXCLUDED.workload
          RETURNING id, name, created_at`,
    );
    const row = rows[0];
    if (!row) {
      throw new Error("Scenario insert returned no row.");
    }

    const createdAt = new Date(row.created_at).toISOString();
    const response = createdScenarioResponseSchema.parse({
      id: row.id,
      name: row.name,
      createdAt,
    });

    return Response.json(response, { status: 201 });
  } catch (error) {
    if (error instanceof ScenarioStorageUnavailableError) {
      return Response.json(
        { error: error.message },
        { status: 503 },
      );
    }
    throw error;
  }
}
