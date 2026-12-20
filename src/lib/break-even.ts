import { RATE_CARD } from "../config";

export interface BreakEvenPoint {
  month: number;
  onPremCumulativeCost: number;
  cloudCumulativeCost: number;
}

export interface BreakEvenProjection {
  points: BreakEvenPoint[];
  breakEvenMonth: number | null;
}

export function buildBreakEvenProjection(
  cloudMonthlyCost: number,
  onPremServerCount: number,
  sharedMonthlyCost: number,
): BreakEvenProjection {
  const { amortizationMonths, oneTimePurchasePriceINR, monthlyPowerAndUpkeepINR } =
    RATE_CARD.onPrem;
  const points: BreakEvenPoint[] = [
    { month: 0, onPremCumulativeCost: 0, cloudCumulativeCost: 0 },
  ];

  for (let month = 1; month <= amortizationMonths; month += 1) {
    points.push({
      month,
      onPremCumulativeCost:
        onPremServerCount * oneTimePurchasePriceINR +
        month *
          (onPremServerCount * monthlyPowerAndUpkeepINR + sharedMonthlyCost),
      cloudCumulativeCost: month * cloudMonthlyCost,
    });
  }

  const breakEvenPoint = points.find(
    (point) =>
      point.month > 0 &&
      point.onPremCumulativeCost <= point.cloudCumulativeCost,
  );

  return {
    points,
    breakEvenMonth: breakEvenPoint?.month ?? null,
  };
}
