import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./[id]/route";
import { POST } from "./route";
import { WORKLOAD_PRESETS } from "../../../lib/presets";
import { ScenarioStorageUnavailableError } from "../../../lib/scenario-storage";

const storage = vi.hoisted(() => ({
  sql: vi.fn<(...args: unknown[]) => Promise<unknown[]>>(async () => []),
  getScenarioSql: vi.fn(),
  initializeScenarioTable: vi.fn(),
  withScenarioStorageRetry: vi.fn(
    async (operation: () => Promise<unknown>) => operation(),
  ),
}));

vi.mock("../../../lib/scenario-storage", () => ({
  getScenarioSql: storage.getScenarioSql,
  initializeScenarioTable: storage.initializeScenarioTable,
  withScenarioStorageRetry: storage.withScenarioStorageRetry,
  ScenarioStorageUnavailableError: class ScenarioStorageUnavailableError extends Error {},
}));

function createRequest(body: string): Request {
  return new Request("http://localhost/api/scenarios", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

describe("/api/scenarios", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storage.sql.mockResolvedValue([]);
    storage.getScenarioSql.mockReturnValue(storage.sql);
    storage.initializeScenarioTable.mockResolvedValue(undefined);
    storage.withScenarioStorageRetry.mockImplementation(
      async (operation: () => Promise<unknown>) => operation(),
    );
  });

  it("returns field errors for invalid scenario input", async () => {
    const response = await POST(createRequest(JSON.stringify({ workload: {} })));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "Scenario input is invalid.",
    });
    expect(storage.getScenarioSql).not.toHaveBeenCalled();
  });

  it("persists a validated workload and returns its short ID", async () => {
    const workload = WORKLOAD_PRESETS[0].workload;
    storage.sql.mockResolvedValue([
      {
        id: "0123456789ab",
        name: workload.name,
        created_at: "2026-03-16T12:00:00.000Z",
      },
    ]);

    const response = await POST(
      createRequest(JSON.stringify({ workload })),
    );
    const result = await response.json();

    expect(response.status).toBe(201);
    expect(result).toMatchObject({
      id: "0123456789ab",
      name: workload.name,
    });
    expect(storage.sql).toHaveBeenCalledWith(
      expect.any(Array),
      expect.any(String),
      workload.name,
      JSON.stringify(workload),
    );
  });

  it("returns 503 when Neon storage is not configured", async () => {
    storage.getScenarioSql.mockImplementation(() => {
      throw new ScenarioStorageUnavailableError(
        "DATABASE_URL is not configured.",
      );
    });

    const response = await POST(
      createRequest(
        JSON.stringify({ workload: WORKLOAD_PRESETS[0].workload }),
      ),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: "DATABASE_URL is not configured.",
    });
  });

  it("returns 404 for invalid or unknown scenario IDs", async () => {
    const invalidIdResponse = await GET(
      new Request("http://localhost/api/scenarios/nope"),
      { params: Promise.resolve({ id: "nope" }) },
    );
    expect(invalidIdResponse.status).toBe(404);
    expect(storage.getScenarioSql).not.toHaveBeenCalled();

    const unknownIdResponse = await GET(
      new Request("http://localhost/api/scenarios/0123456789ab"),
      { params: Promise.resolve({ id: "0123456789ab" }) },
    );
    expect(unknownIdResponse.status).toBe(404);
    await expect(unknownIdResponse.json()).resolves.toMatchObject({
      error: "Scenario not found.",
    });
  });

  it("loads the saved workload with its current estimate", async () => {
    const workload = WORKLOAD_PRESETS[0].workload;
    storage.sql.mockResolvedValue([
      {
        id: "0123456789ab",
        name: workload.name,
        workload,
        created_at: "2026-03-16T12:00:00.000Z",
      },
    ]);

    const response = await GET(
      new Request("http://localhost/api/scenarios/0123456789ab"),
      { params: Promise.resolve({ id: "0123456789ab" }) },
    );
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result).toMatchObject({
      id: "0123456789ab",
      workload,
      estimate: {
        workloadName: workload.name,
        costOptions: expect.any(Array),
      },
    });
  });
});
