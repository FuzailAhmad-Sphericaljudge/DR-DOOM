"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { requestSavedScenario } from "@/lib/client-scenarios";
import type { ScenarioResponse } from "@/lib/schemas";
import ResultsPanel from "@/components/ResultsPanel";

interface ScenarioPageContentProps {
  id: string;
}

export default function ScenarioPageContent({
  id,
}: ScenarioPageContentProps) {
  const [scenario, setScenario] = useState<ScenarioResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    requestSavedScenario(id)
      .then((savedScenario) => {
        if (!cancelled) {
          setScenario(savedScenario);
        }
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "The saved scenario could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  function retry() {
    setScenario(null);
    setError(null);
    setIsLoading(true);
    setAttempt((current) => current + 1);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="font-extrabold tracking-tight">
            DR DOOM
          </Link>
          <Link
            href="/"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-teal-100"
          >
            New estimate
          </Link>
        </div>
      </header>

      <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {isLoading ? (
          <section
            className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm"
            role="status"
            aria-live="polite"
          >
            <p className="font-semibold text-teal-800">
              Loading saved scenario...
            </p>
            <p className="mt-2 text-sm text-slate-600">
              The database may be waking up. This request retries once if needed.
            </p>
          </section>
        ) : error ? (
          <section
            className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center"
            role="alert"
          >
            <h1 className="text-2xl font-bold">Scenario unavailable</h1>
            <p className="mt-2 text-rose-900">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-5 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-900 focus:outline-none focus:ring-4 focus:ring-teal-100"
            >
              Try again
            </button>
          </section>
        ) : scenario ? (
          <>
            <div className="mb-6">
              <p className="text-sm font-semibold text-teal-700">
                Shared scenario
              </p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
                {scenario.name}
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Saved {new Date(scenario.createdAt).toLocaleString()}
              </p>
            </div>
            <ResultsPanel
              workloadName={scenario.estimate.workloadName}
              recommendation={scenario.estimate.recommendation}
              costOptions={scenario.estimate.costOptions}
              hourlySimulation={scenario.estimate.hourlySimulation}
              mixedPlan={scenario.estimate.mixedPlan}
            />
          </>
        ) : null}
      </main>
    </div>
  );
}
