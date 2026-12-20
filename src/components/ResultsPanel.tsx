import CostComparisonTable from "@/components/CostComparisonTable";
import ElasticityChart from "@/components/ElasticityChart";
import RecommendationCard from "@/components/RecommendationCard";
import BreakEvenChart from "@/components/BreakEvenChart";
import PrintReportButton from "@/components/PrintReportButton";
import type { EstimateOption } from "@/lib/schemas";
import type { EstimateResponse } from "@/lib/schemas";
import type {
  RecommendationResult,
  ScalingSimulationResult,
} from "@/lib/types";

interface ResultsPanelProps {
  workloadName: string;
  recommendation: RecommendationResult;
  costOptions: EstimateOption[];
  hourlySimulation: ScalingSimulationResult;
  mixedPlan: EstimateResponse["mixedPlan"];
}

const formatINR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export default function ResultsPanel({
  workloadName,
  recommendation,
  costOptions,
  hourlySimulation,
  mixedPlan,
}: ResultsPanelProps) {
  const breaches = hourlySimulation.hourlyResults.filter(
    (hour) => hour.shortfall > 0,
  );
  const onPremOption = costOptions.find((option) => option.id === "on-prem");
  const cheapestStandardCloudOption = costOptions
    .filter((option) => option.id !== "on-prem")
    .reduce<EstimateOption | undefined>(
      (cheapest, option) =>
        !cheapest || option.breakdown.total < cheapest.breakdown.total
          ? option
          : cheapest,
      undefined,
    );
  const mixedCloudOption = {
    name: `Mixed IaaS ${mixedPlan.size}`,
    breakdown: mixedPlan.breakdown,
  };
  const cloudOption =
    !cheapestStandardCloudOption ||
    mixedPlan.breakdown.total < cheapestStandardCloudOption.breakdown.total
      ? mixedCloudOption
      : cheapestStandardCloudOption;

  return (
    <div className="print-report space-y-6">
      <PrintReportButton />
      <h2 className="hidden text-2xl font-extrabold print:block">
        DR DOOM · Cloud scenario report
      </h2>
      <RecommendationCard
        workloadName={workloadName}
        recommendation={recommendation}
      />

      <section
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        aria-labelledby="cost-heading"
      >
        <div className="mb-5">
          <p className="text-sm font-semibold text-teal-700">02 / Cost</p>
          <h2 id="cost-heading" className="mt-1 text-2xl font-bold">
            Estimated monthly costs
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Includes compute, storage, and data transfer where applicable.
          </p>
        </div>

        <CostComparisonTable options={costOptions} />
      </section>

      <section
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        aria-labelledby="mixed-plan-heading"
      >
        <div className="mb-5">
          <p className="text-sm font-semibold text-teal-700">
            03 / Reserved plus on-demand
          </p>
          <h2 id="mixed-plan-heading" className="mt-1 text-2xl font-bold">
            Cheapest mixed IaaS plan
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Reserves the best base count for the full month and uses delayed
            on-demand capacity only when the simulated traffic needs it.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Best instance size</p>
            <p className="mt-1 font-bold capitalize">{mixedPlan.size}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Reserved base</p>
            <p className="mt-1 font-bold">
              {mixedPlan.reservedInstances} instance(s)
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Peak on-demand overflow</p>
            <p className="mt-1 font-bold">
              {mixedPlan.onDemandPeakInstances} instance(s)
            </p>
          </div>
          <div className="rounded-xl bg-teal-50 p-4">
            <p className="text-sm text-teal-800">Mixed monthly total</p>
            <p className="mt-1 font-bold text-teal-900">
              {formatINR.format(mixedPlan.breakdown.total)}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap justify-between gap-3 rounded-xl border border-slate-200 p-4 text-sm">
          <p>
            Compute: {formatINR.format(mixedPlan.reservedComputeINR)} reserved
            {" + "}
            {formatINR.format(mixedPlan.onDemandComputeINR)} on-demand
          </p>
          <p className="font-semibold">
            {mixedPlan.savingsINR >= 0
              ? `Saving ${formatINR.format(mixedPlan.savingsINR)} (${mixedPlan.savingsPercent.toFixed(2)}%) versus all on-demand.`
              : `Costs ${formatINR.format(Math.abs(mixedPlan.savingsINR))} more than all on-demand.`}
          </p>
        </div>
        {mixedPlan.slaBreachHours.length > 0 ? (
          <p className="mt-3 text-sm text-rose-800" role="alert">
            The mixed plan has scale-up-delay SLA breaches at hour(s):{" "}
            {mixedPlan.slaBreachHours.join(", ")}.
          </p>
        ) : (
          <p className="mt-3 text-sm text-emerald-800" role="status">
            The mixed plan has no simulated SLA breach hours.
          </p>
        )}
      </section>

      <section
        className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        aria-labelledby="elasticity-heading"
      >
        <div className="mb-4">
          <p className="text-sm font-semibold text-teal-700">04 / Elasticity</p>
          <h2 id="elasticity-heading" className="mt-1 text-2xl font-bold">
            24-hour scaling simulation
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Uses the ABES PaaS instance profile as the autoscaling reference.
            Red dashed lines mark hours when scale-up delay causes a capacity
            shortfall.
          </p>
        </div>

        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Daily cost with scaling</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {formatINR.format(hourlySimulation.totalCostWithScaling)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Daily cost at peak capacity</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {formatINR.format(hourlySimulation.staticPeakCost)}
            </p>
          </div>
          <div className="rounded-xl bg-teal-50 p-4">
            <p className="text-sm text-teal-800">Daily compute saved</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-teal-900">
              {hourlySimulation.savingsPercent.toFixed(2)}%
            </p>
          </div>
        </div>

        <ElasticityChart simulation={hourlySimulation} />

        {breaches.length > 0 ? (
          <div
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900"
            role="alert"
            aria-live="polite"
          >
            <h3 className="font-semibold">SLA breach hours</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {breaches.map((breach) => (
                <li
                  key={breach.hour}
                  className="rounded-md bg-white px-3 py-1.5 text-sm font-medium"
                >
                  {formatHour(breach.hour)} · short by{" "}
                  {breach.shortfall.toFixed(2)} RPS
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p
            className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
            role="status"
          >
            No SLA breach hours for this workload.
          </p>
        )}
      </section>

      {cloudOption && onPremOption && (
        <section
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
          aria-labelledby="break-even-heading"
        >
          <div className="mb-4">
            <p className="text-sm font-semibold text-teal-700">
              05 / Ownership horizon
            </p>
            <h2 id="break-even-heading" className="mt-1 text-2xl font-bold">
              On-prem versus cloud break-even
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Compares on-prem ownership with the lowest monthly cloud option:
              {` ${cloudOption.name}.`}
            </p>
          </div>
          <BreakEvenChart
            cloudOption={cloudOption}
            onPremOption={onPremOption}
          />
        </section>
      )}
    </div>
  );
}
