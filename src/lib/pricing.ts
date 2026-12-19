import {
  HOURS_PER_DAY,
  HOURS_PER_MONTH,
  RATE_CARD,
  SYSTEM,
} from "../config";
import type { Workload } from "./types";
import { simulateElasticity } from "./elasticity";

export type IaaSSize = keyof typeof RATE_CARD.iaas.sizes;

export interface MonthlyCostBreakdown {
  compute: number;
  storage: number;
  transfer: number;
  total: number;
  notes: string[];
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

function simulatedMonthlyCompute(
  workload: Workload,
  capacityRps: number,
  hourlyRateINR: number,
): { compute: number; notes: string[] } {
  const rpsByHour = workload.hourlyTrafficCurve.map(
    (trafficShare) => workload.peakRps * trafficShare,
  );
  const simulation = simulateElasticity(rpsByHour, capacityRps, hourlyRateINR);
  const daysPerMonth = HOURS_PER_MONTH / HOURS_PER_DAY;
  const notes = [
    `Repeats the simulated ${HOURS_PER_DAY}-hour traffic curve for the billing month.`,
    simulation.slaBreachHours.length > 0
      ? `Scale-up delay breaches hours ${simulation.slaBreachHours.join(", ")}.`
      : "No scale-up delay breaches in the daily traffic curve.",
  ];

  return {
    compute: simulation.totalCostWithScaling * daysPerMonth,
    notes,
  };
}

export function monthlyCostIaaSOnDemand(
  workload: Workload,
  size: IaaSSize,
): MonthlyCostBreakdown {
  const sizeRate = RATE_CARD.iaas.sizes[size];
  const simulation = simulatedMonthlyCompute(
    workload,
    sizeRate.capacityRps,
    sizeRate.hourlyRateINR,
  );
  const usage = usageCharges(workload);

  return createBreakdown(
    simulation.compute,
    usage.storage,
    usage.transfer,
    simulation.notes,
  );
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
): MonthlyCostBreakdown {
  const instance = RATE_CARD.paas.appInstance;
  const simulation = simulatedMonthlyCompute(
    workload,
    instance.capacityRps,
    instance.hourlyRateINR,
  );
  const usage = usageCharges(workload);

  return createBreakdown(
    simulation.compute,
    usage.storage,
    usage.transfer,
    simulation.notes,
  );
}

export function monthlyCostSaaS(workload: Workload): MonthlyCostBreakdown {
  const subscription =
    workload.users * RATE_CARD.saas.monthlyRatePerUserINR;

  return createBreakdown(subscription, 0, 0, [
    "Subscription-only pricing; the subscription is shown in the compute line.",
    "SaaS storage and transfer charges are excluded.",
  ]);
}

export function onPremServerCount(workload: Workload): number {
  const capacityAtTargetUtilisation =
    RATE_CARD.onPrem.vmSize.capacityRps * SYSTEM.targetUtilisation;

  return Math.max(
    SYSTEM.minInstances,
    Math.ceil(workload.peakRps / capacityAtTargetUtilisation),
  );
}

export function monthlyCostOnPrem(workload: Workload): MonthlyCostBreakdown {
  const vm = RATE_CARD.onPrem;
  const serverCount = onPremServerCount(workload);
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
