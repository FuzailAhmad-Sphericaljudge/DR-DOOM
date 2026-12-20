import {
  createdScenarioResponseSchema,
  estimateErrorResponseSchema,
  scenarioResponseSchema,
} from "@/lib/schemas";
import type { ScenarioResponse, WorkloadInput } from "@/lib/schemas";

export async function requestSaveScenario(
  workload: WorkloadInput,
): Promise<{ id: string }> {
  const response = await fetch("/api/scenarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workload }),
  });
  const body: unknown = await readJson(response);

  if (!response.ok) {
    throw apiError(body, response.status);
  }

  const created = createdScenarioResponseSchema.safeParse(body);
  if (!created.success) {
    throw new Error("The scenario API returned an invalid response.");
  }

  return { id: created.data.id };
}

export async function requestSavedScenario(
  id: string,
): Promise<ScenarioResponse> {
  const response = await fetch(`/api/scenarios/${encodeURIComponent(id)}`);
  const body: unknown = await readJson(response);

  if (!response.ok) {
    throw apiError(body, response.status);
  }

  const scenario = scenarioResponseSchema.safeParse(body);
  if (!scenario.success) {
    throw new Error("The scenario API returned an invalid response.");
  }

  return scenario.data;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("The scenario API returned invalid JSON.");
  }
}

function apiError(body: unknown, status: number): Error {
  const parsed = estimateErrorResponseSchema.safeParse(body);
  if (!parsed.success) {
    return new Error(`Scenario request failed (${status}).`);
  }

  const details = parsed.data.issues
    ?.map((issue) => `${issue.path}: ${issue.message}`)
    .join(" ");
  return new Error(
    details ? `${parsed.data.error} ${details}` : parsed.data.error,
  );
}
