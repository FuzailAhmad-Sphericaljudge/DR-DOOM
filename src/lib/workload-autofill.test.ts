import { describe, expect, it } from "vitest";
import { TRAFFIC_CURVE_PRESETS } from "../config";
import { parseWorkloadDescription } from "./workload-autofill";

describe("parseWorkloadDescription", () => {
  it("uses the matching preset and extracts workload details", () => {
    const result = parseWorkloadDescription(
      "Food delivery app for 2.5k users, 90 RPS, 250 GB storage, 1000 GB data transfer out, needs root access and data must stay on campus.",
    );

    expect(result.matchedPresetId).toBe("food-delivery");
    expect(result.workload).toMatchObject({
      name: "Food delivery",
      users: 2500,
      peakRps: 90,
      storageGB: 250,
      dataOutGB: 1000,
      needsOsControl: true,
      dataMustStayOnCampus: true,
      workloadCategory: "standard-web-app",
    });
  });

  it("uses the configured flat curve for steady workloads", () => {
    const result = parseWorkloadDescription(
      "A steady generic application for 300 users and 1.2k requests per second.",
    );

    expect(result.matchedPresetId).toBeNull();
    expect(result.workload.hourlyTrafficCurve).toEqual(
      TRAFFIC_CURVE_PRESETS.flat,
    );
    expect(result.workload).toMatchObject({
      name: "Custom workload",
      users: 300,
      peakRps: 1200,
      workloadCategory: "standard-web-app",
      dataMustStayOnCampus: false,
    });
    expect(result.notice.toLowerCase()).toContain("review");
  });
});
