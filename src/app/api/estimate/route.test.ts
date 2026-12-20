import { describe, expect, it } from "vitest";
import { WORKLOAD_LIMITS } from "../../../config";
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

  it("rejects zero users, negative values, and values above configured limits", async () => {
    const baseWorkload = WORKLOAD_PRESETS[0].workload;
    const invalidCases = [
      { field: "users", value: 0, message: "Users must be at least 1." },
      {
        field: "peakRps",
        value: -1,
        message: "Peak RPS cannot be negative.",
      },
      {
        field: "storageGB",
        value: -1,
        message: "Storage cannot be negative.",
      },
      {
        field: "dataOutGB",
        value: -1,
        message: "Data transfer out cannot be negative.",
      },
      {
        field: "peakRps",
        value: WORKLOAD_LIMITS.peakRps + 1,
        message: `Peak RPS cannot exceed ${WORKLOAD_LIMITS.peakRps}.`,
      },
    ] as const;

    for (const invalidCase of invalidCases) {
      const workload = {
        ...baseWorkload,
        [invalidCase.field]: invalidCase.value,
      };
      const response = await POST(createRequest(JSON.stringify(workload)));
      const result = await response.json();

      expect(response.status).toBe(400);
      expect(result.issues).toContainEqual(
        expect.objectContaining({
          path: invalidCase.field,
          message: invalidCase.message,
        }),
      );
    }
  });

  it("accepts configured maximum values and keeps estimates finite", async () => {
    const workload = {
      ...WORKLOAD_PRESETS[0].workload,
      users: WORKLOAD_LIMITS.users,
      peakRps: WORKLOAD_LIMITS.peakRps,
      storageGB: WORKLOAD_LIMITS.storageGB,
      dataOutGB: WORKLOAD_LIMITS.dataOutGB,
      budget: WORKLOAD_LIMITS.budgetINR,
    };
    const response = await POST(createRequest(JSON.stringify(workload)));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(
      result.costOptions.every(
        (option: { breakdown: { total: number } }) =>
          Number.isFinite(option.breakdown.total),
      ),
    ).toBe(true);
    expect(Number.isFinite(result.mixedPlan.breakdown.total)).toBe(true);
  });

  it("handles zero RPS and a flat zero-traffic curve with the minimum instance", async () => {
    const workload = {
      ...WORKLOAD_PRESETS[0].workload,
      peakRps: 0,
      hourlyTrafficCurve: Array(24).fill(0),
    };
    const response = await POST(createRequest(JSON.stringify(workload)));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(
      result.hourlySimulation.hourlyResults.every(
        (hour: { rps: number; provisioned: number; shortfall: number }) =>
          hour.rps === 0 && hour.provisioned === 1 && hour.shortfall === 0,
      ),
    ).toBe(true);
    expect(result.hourlySimulation.slaBreachHours).toEqual([]);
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

  it("explains negative traffic-curve values", async () => {
    const workload = {
      ...WORKLOAD_PRESETS[0].workload,
      hourlyTrafficCurve: [-0.1, ...WORKLOAD_PRESETS[0].workload.hourlyTrafficCurve.slice(1)],
    };
    const response = await POST(createRequest(JSON.stringify(workload)));
    const result = await response.json();

    expect(response.status).toBe(400);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        path: "hourlyTrafficCurve.0",
        message: "Traffic curve values cannot be negative.",
      }),
    );
  });
});
