import { describe, expect, it } from "vitest";
import { POST } from "./route";
import { WORKLOAD_PRESETS } from "../../../lib/presets";

function createRequest(body: string): Request {
  return new Request("http://localhost/api/estimate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

describe("POST /api/estimate", () => {
  it("returns recommendation, all cost options, and hourly PaaS simulation", async () => {
    const workload = WORKLOAD_PRESETS[0].workload;
    const response = await POST(createRequest(JSON.stringify(workload)));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.recommendation.serviceModel).toBe("SaaS");
    expect(result.costOptions).toHaveLength(9);
    expect(result.mixedPlan).toMatchObject({
      size: expect.stringMatching(/^(small|medium|large)$/),
      reservedInstances: expect.any(Number),
      breakdown: { total: expect.any(Number) },
    });
    expect(result.costOptions[0]).toMatchObject({
      id: "iaas-small-on-demand",
      mode: "elastic",
    });
    expect(result.hourlySimulation.hourlyResults).toHaveLength(24);
    expect(
      result.costOptions.find(
        (option: { id: string }) => option.id === "iaas-small-reserved",
      ).slaBreachHours.length,
    ).toBeGreaterThan(0);
    expect(
      result.costOptions.find(
        (option: { id: string }) => option.id === "on-prem",
      ).slaBreachHours,
    ).toEqual([]);
    expect(
      result.costOptions.find(
        (option: { id: string }) => option.id === "saas",
      ).capacityRps,
    ).toBeNull();
  });

  it("returns a clear 400 for malformed JSON", async () => {
    const response = await POST(createRequest("{"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: "Request body must contain valid JSON.",
    });
  });

  it("returns field errors for invalid workload input", async () => {
    const workload = { ...WORKLOAD_PRESETS[0].workload, users: 0 };
    const response = await POST(createRequest(JSON.stringify(workload)));
    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.error).toBe("Workload input is invalid.");
    expect(result.issues).toContainEqual(
      expect.objectContaining({ path: "users" }),
    );
  });

  it("returns a field error when the curve is not 24 hours", async () => {
    const workload = {
      ...WORKLOAD_PRESETS[0].workload,
      hourlyTrafficCurve: [0.5, 0.5],
    };
    const response = await POST(createRequest(JSON.stringify(workload)));
    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ path: "hourlyTrafficCurve" }),
    );
  });
});
