import { estimateWorkload } from "../../../../lib/estimate";
import {
  scenarioResponseSchema,
  workloadSchema,
} from "../../../../lib/schemas";
import {
  getScenarioSql,
  initializeScenarioTable,
  ScenarioStorageUnavailableError,
  withScenarioStorageRetry,
} from "../../../../lib/scenario-storage";

type ScenarioRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: Request,
  { params }: ScenarioRouteContext,
) {
  const { id } = await params;
  if (!/^[0-9a-f]{12}$/.test(id)) {
    return Response.json({ error: "Scenario not found." }, { status: 404 });
  }

  let rows: Awaited<ReturnType<ReturnType<typeof getScenarioSql>>>;
  try {
    const sql = getScenarioSql();
    await initializeScenarioTable(sql);
    rows = await withScenarioStorageRetry(
      () =>
        sql`SELECT id, name, workload, created_at
          FROM scenarios WHERE id = ${id} LIMIT 1`,
    );
  } catch (error) {
    if (error instanceof ScenarioStorageUnavailableError) {
      return Response.json(
        { error: error.message },
        { status: 503 },
      );
    }
    throw error;
  }

  const row = rows[0];
  if (!row) {
    return Response.json({ error: "Scenario not found." }, { status: 404 });
  }

  const workload = workloadSchema.parse(row.workload);
  const result = scenarioResponseSchema.parse({
    id: row.id,
    name: row.name,
    workload,
    createdAt: new Date(row.created_at).toISOString(),
    estimate: estimateWorkload(workload),
  });
  return Response.json(result);
}
