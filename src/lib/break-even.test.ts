import { describe, expect, it } from "vitest";
import { RATE_CARD } from "../config";
import { buildBreakEvenProjection } from "./break-even";

describe("buildBreakEvenProjection", () => {
  it("projects one-time on-prem cost and finds the first cheaper month", () => {
    const projection = buildBreakEvenProjection(30_000, 1, 0);

    expect(projection.points).toHaveLength(
      RATE_CARD.onPrem.amortizationMonths + 1,
    );
    expect(projection.points[1]).toEqual({
      month: 1,
      onPremCumulativeCost:
        RATE_CARD.onPrem.oneTimePurchasePriceINR +
        RATE_CARD.onPrem.monthlyPowerAndUpkeepINR,
      cloudCumulativeCost: 30_000,
    });
    expect(projection.breakEvenMonth).toBe(9);
  });

  it("reports no break-even when cloud remains cheaper for the full period", () => {
    const projection = buildBreakEvenProjection(1_000, 1, 0);

    expect(projection.breakEvenMonth).toBeNull();
  });
});
