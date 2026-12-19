import {
  ELASTICITY_STUB,
  HOURS_PER_MONTH,
  RATE_CARD,
  SYSTEM,
} from "../config";
import type { Workload } from "./types";

export type IaaSSize = keyof typeof RATE_CARD.iaas.sizes;

export interface MonthlyCostBreakdown {
  compute: number;
  storage: number;
  transfer: number;
  total: number;
  notes: string[];
}

type DailyInstanceCounts = readonly number[];

function monthlyInstanceHours(dailyCounts: DailyInstanceCounts): number {
  if (dailyCounts.length !== ELASTICITY_STUB.dailyInstanceCounts.length) {
    throw new RangeError("Instance-count curve must contain 24 hourly values.");
  }

  const instancesPerDay = dailyCounts.reduce((total, count) => {
    if (!Number.isSafeInteger(count) || count < SYSTEM.minInstances) {
      throw new RangeError("Hourly instance counts must be integers at or above the minimum.");
    }

    return total + count;
  }, 0);

  return instancesPerDay * (HOURS_PER_MONTH / dailyCounts.length);
}

function roundToPaise(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function createBreakdown(
  compute: number,
  storage: number,
  transfer: number,
  notes: string[],
): MonthlyCostBreakdown {
  const roundedCompute = roundToPaise(compute);
  const roundedStorage = roundToPaise(storage);
  const roundedTransfer = roundToPaise(transfer);

  return {
    compute: roundedCompute,
    storage: roundedStorage,
    transfer: roundedTransfer,
    total: roundToPaise(roundedCompute + roundedStorage + roundedTransfer),
    notes,
  };
}

function usageCharges(workload: Workload) {
  return {
    storage:
      workload.storageGB * RATE_CARD.storage.pricePerGBMonthINR,
    transfer:
      workload.dataOutGB * RATE_CARD.dataTransferOut.pricePerGBINR,
  };
}

export function monthlyCostIaaSOnDemand(
  workload: Workload,
  size: IaaSSize,
  dailyCounts: DailyInstanceCounts = ELASTICITY_STUB.dailyInstanceCounts,
): MonthlyCostBreakdown {
  const rate = RATE_CARD.iaas.sizes[size].hourlyRateINR;
  const compute = rate * monthlyInstanceHours(dailyCounts);
  const usage = usageCharges(workload);

  return createBreakdown(compute, usage.storage, usage.transfer, [
    "Repeats the selected 24-hour instance-count curve across the billing month.",
  ]);
}

export function monthlyCostIaaSReserved(
  workload: Workload,
  size: IaaSSize,
): MonthlyCostBreakdown {
  const reservation = RATE_CARD.iaas.reserved;
  const rate = RATE_CARD.iaas.sizes[size].hourlyRateINR;
  const compute =
    rate * (1 - reservation.discountRate) * reservation.billedHoursPerMonth;
  const usage = usageCharges(workload);

  return createBreakdown(compute, usage.storage, usage.transfer, [
    "Reserved capacity is billed for every configured hour of the month, regardless of use.",
  ]);
}

export function monthlyCostPaaS(
  workload: Workload,
  dailyCounts: DailyInstanceCounts = ELASTICITY_STUB.dailyInstanceCounts,
): MonthlyCostBreakdown {
  const compute =
    RATE_CARD.paas.appInstance.hourlyRateINR *
    monthlyInstanceHours(dailyCounts);
  const usage = usageCharges(workload);

  return createBreakdown(compute, usage.storage, usage.transfer, [
    "Repeats the selected 24-hour instance-count curve across the billing month.",
  ]);
}

export function monthlyCostSaaS(workload: Workload): MonthlyCostBreakdown {
  const subscription =
    workload.users * RATE_CARD.saas.monthlyRatePerUserINR;

  return createBreakdown(subscription, 0, 0, [
    "Subscription-only pricing; the subscription is shown in the compute line.",
    "SaaS storage and transfer charges are excluded.",
  ]);
}

export function monthlyCostOnPrem(workload: Workload): MonthlyCostBreakdown {
  const vm = RATE_CARD.onPrem;
  const capacityAtTargetUtilisation =
    vm.vmSize.capacityRps * SYSTEM.targetUtilisation;
  const serverCount = Math.max(
    SYSTEM.minInstances,
    Math.ceil(workload.peakRps / capacityAtTargetUtilisation),
  );
  const monthlyCostPerServer =
    vm.oneTimePurchasePriceINR / vm.amortizationMonths +
    vm.monthlyPowerAndUpkeepINR;
  const usage = usageCharges(workload);

  return createBreakdown(
    serverCount * monthlyCostPerServer,
    usage.storage,
    usage.transfer,
    [
      `Sized for peak with ${serverCount} Large server(s); no elasticity.`,
    ],
  );
}
