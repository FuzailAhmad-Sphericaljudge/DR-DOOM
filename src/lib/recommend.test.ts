import { describe, expect, it } from "vitest";
import { RECOMMENDATION_RULES, recommend } from "./recommend";
import type { HourlyTrafficCurve, Workload } from "./types";
import { WORKLOAD_PRESETS } from "./presets";

const steadyCurve: HourlyTrafficCurve = [
  1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1,
];

const burstyCurve: HourlyTrafficCurve = [
  1, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0,
];

function createWorkload(overrides: Partial<Workload> = {}): Workload {
  return {
    ...WORKLOAD_PRESETS[1].workload,
    workloadCategory: "other",
    hourlyTrafficCurve: steadyCurve,
    needsOsControl: false,
    dataMustStayOnCampus: false,
    sharedWithColleges: false,
    ...overrides,
  };
}

describe("transparent workload recommendations", () => {
  it("recommends IaaS when OS control is required", () => {
    const result = recommend(createWorkload({ needsOsControl: true }));

    expect(result.serviceModel).toBe("IaaS");
    expect(result.deploymentModel).toBe("public");
    expect(result.firedRuleIds).toEqual(["R1", "R7"]);
  });

  it("recommends PaaS for a bursty standard web app", () => {
    const result = recommend(
      createWorkload({
        workloadCategory: "standard-web-app",
        hourlyTrafficCurve: burstyCurve,
      }),
    );

    expect(result.serviceModel).toBe("PaaS");
    expect(result.firedRuleIds).toEqual(["R2", "R7"]);
    expect(result.reason).toContain("PaaS avoids operating-system management");
    expect(result.reason).toContain("Public deployment is the default");
  });

  it("recommends SaaS for a generic business function", () => {
    const result = recommend(
      createWorkload({ workloadCategory: "business-function" }),
    );

    expect(result.serviceModel).toBe("SaaS");
    expect(result.firedRuleIds).toEqual(["R3", "R7"]);
  });

  it("recommends hybrid when campus data has bursty traffic", () => {
    const result = recommend(
      createWorkload({
        dataMustStayOnCampus: true,
        hourlyTrafficCurve: burstyCurve,
      }),
    );

    expect(result.deploymentModel).toBe("hybrid");
    expect(result.firedRuleIds).toEqual(["R4", "R8"]);
  });

  it("recommends private deployment when campus traffic is steady", () => {
    const result = recommend(
      createWorkload({ dataMustStayOnCampus: true }),
    );

    expect(result.deploymentModel).toBe("private");
    expect(result.firedRuleIds).toEqual(["R5", "R8"]);
  });

  it("recommends community deployment for shared college workloads", () => {
    const result = recommend(
      createWorkload({ sharedWithColleges: true }),
    );

    expect(result.deploymentModel).toBe("community");
    expect(result.firedRuleIds).toEqual(["R6", "R8"]);
  });

  it("uses PaaS and public cloud when no specific rule applies", () => {
    const result = recommend(createWorkload());

    expect(result.serviceModel).toBe("PaaS");
    expect(result.deploymentModel).toBe("public");
    expect(result.firedRuleIds).toEqual(["R7", "R8"]);
  });

  it("exposes all rules through the shared rules collection", () => {
    expect(RECOMMENDATION_RULES.map((rule) => rule.id)).toEqual([
      "R1",
      "R2",
      "R3",
      "R4",
      "R5",
      "R6",
      "R7",
      "R8",
    ]);
  });
});
