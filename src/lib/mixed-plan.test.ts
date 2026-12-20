import { describe, expect, it } from "vitest";
import { HOURS_PER_MONTH, RATE_CARD } from "../config";
import { WORKLOAD_PRESETS } from "./presets";
import { optimizeMixedPlan } from "./mixed-plan";

describe("optimizeMixedPlan", () => {
  it("uses the cheapest one-instance reservation for a zero-traffic workload", () => {
    const preset = WORKLOAD_PRESETS[0].workload;
    const workload = {
      ...preset,
      peakRps: 0,
      storageGB: 0,
      dataOutGB: 0,
    };

    const result = optimizeMixedPlan(workload);

    expect(result.size).toBe("small");
    expect(result.reservedInstances).toBe(1);
    expect(result.onDemandPeakInstances).toBe(0);
    expect(result.reservedComputeINR).toBe(
      RATE_CARD.iaas.sizes.small.hourlyRateINR *
        (1 - RATE_CARD.iaas.reserved.discountRate) *
        HOURS_PER_MONTH,
    );
    expect(result.savingsINR).toBe(
      result.allOnDemandMonthlyCost - result.breakdown.total,
    );
  });

  it("returns an explicit SLA breach list and finite savings for bursty traffic", () => {
    const result = optimizeMixedPlan(WORKLOAD_PRESETS[1].workload);

    expect(result.reservedInstances).toBeGreaterThanOrEqual(1);
    expect(result.breakdown.total).toBeGreaterThan(0);
    expect(Number.isFinite(result.savingsPercent)).toBe(true);
    expect(result.slaBreachHours.every((hour) => hour >= 0 && hour < 24)).toBe(
      true,
    );
  });
});
