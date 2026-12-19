"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { RATE_CARD } from "@/config";
import {
  monthlyCostIaaSOnDemand,
  monthlyCostIaaSReserved,
  monthlyCostOnPrem,
  monthlyCostPaaS,
  monthlyCostSaaS,
  type IaaSSize,
} from "@/lib/pricing";
import { recommend } from "@/lib/recommend";
import { simulateElasticity } from "@/lib/elasticity";
import type { ScalingSimulationResult, Workload } from "@/lib/types";
import type { CostOption } from "@/components/CostComparisonTable";
import ResultsPanel from "@/components/ResultsPanel";
import WorkloadForm from "@/components/WorkloadForm";

interface WorkloadAnalysis {
  workloadName: string;
  recommendation: ReturnType<typeof recommend>;
  costOptions: CostOption[];
  elasticity: ScalingSimulationResult;
}

const iaasSizes: IaaSSize[] = ["small", "medium", "large"];

function calculateWorkload(workload: Workload): WorkloadAnalysis {
  const costOptions: CostOption[] = iaasSizes.flatMap((size) => {
    const label = `${size[0].toUpperCase()}${size.slice(1)}`;

    return [
      {
        name: `IaaS ${label} · on-demand`,
        breakdown: monthlyCostIaaSOnDemand(workload, size),
      },
      {
        name: `IaaS ${label} · reserved`,
        breakdown: monthlyCostIaaSReserved(workload, size),
      },
    ];
  });

  costOptions.push(
    { name: "PaaS app instance", breakdown: monthlyCostPaaS(workload) },
    { name: "SaaS subscription", breakdown: monthlyCostSaaS(workload) },
    { name: "On-prem Large server", breakdown: monthlyCostOnPrem(workload) },
  );

  const rpsByHour = workload.hourlyTrafficCurve.map(
    (trafficShare) => workload.peakRps * trafficShare,
  );
  const paasInstance = RATE_CARD.paas.appInstance;

  return {
    workloadName: workload.name,
    recommendation: recommend(workload),
    costOptions,
    elasticity: simulateElasticity(
      rpsByHour,
      paasInstance.capacityRps,
      paasInstance.hourlyRateINR,
    ),
  };
}

export default function WorkloadAdvisor() {
  const [analysis, setAnalysis] = useState<WorkloadAnalysis | null>(null);
  const [calculationError, setCalculationError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [showResults, setShowResults] = useState(false);

  function analyze(workload: Workload) {
    setCalculationError(null);
    startTransition(() => {
      try {
        setAnalysis(calculateWorkload(workload));
        setShowResults(true);
      } catch (error) {
        setAnalysis(null);
        setCalculationError(
          error instanceof Error
            ? error.message
            : "The workload could not be analyzed. Check the inputs and try again.",
        );
      }
    });
  }

  function editWorkload() {
    setAnalysis(null);
    setCalculationError(null);
    setShowResults(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-teal-800 text-lg font-black text-white">
              D
            </span>
            <span>
              <span className="block font-extrabold tracking-tight">DR DOOM</span>
              <span className="block text-xs text-slate-500">
                ABES Cloud advisor
              </span>
            </span>
          </Link>
          <nav aria-label="Main navigation">
            <Link
              href="/how-we-decide"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-teal-100"
            >
              How we decide
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {showResults && analysis ? (
          <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-teal-700">
                  Analysis complete
                </p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
                  Your workload results
                </h1>
              </div>
              <button
                type="button"
                onClick={editWorkload}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-teal-100"
              >
                Edit workload
              </button>
            </div>
            <ResultsPanel
              workloadName={analysis.workloadName}
              recommendation={analysis.recommendation}
              costOptions={analysis.costOptions}
              elasticity={analysis.elasticity}
            />
          </div>
        ) : (
          <>
            <section className="mb-8 max-w-3xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">
                <span aria-hidden="true" className="size-2 rounded-full bg-teal-600" />
                A practical cloud plan for your workload
              </p>
              <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
                Plan your cloud before the bill arrives.
              </h1>
              <p className="mt-4 text-lg leading-8 text-slate-600">
                Compare service models, deployment options, monthly costs, and
                scale-up behavior using the fictional ABES Cloud rate card.
              </p>
            </section>

            {calculationError && (
              <div
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
                role="alert"
              >
                {calculationError}
              </div>
            )}

            <WorkloadForm
              isLoading={isPending}
              onAnalyze={analyze}
              onEdited={() => setCalculationError(null)}
            />

            <section
              className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center"
              aria-live="polite"
            >
              {isPending ? (
                <p role="status" className="font-medium text-teal-800">
                  Calculating your recommendation, costs, and scaling profile...
                </p>
              ) : (
                <>
                  <p className="font-semibold text-slate-800">
                    Your results will appear here
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Choose a preset or enter a custom workload, then analyze it.
                  </p>
                </>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5 text-sm text-slate-500 sm:px-6 lg:px-8">
          Estimates are illustrative and use ABES Cloud&apos;s fictional rate
          card. Workload inputs are not saved.
        </div>
      </footer>
    </div>
  );
}
