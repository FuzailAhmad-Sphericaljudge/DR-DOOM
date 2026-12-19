"use client";

import Link from "next/link";
import { useState } from "react";
import WorkloadForm from "@/components/WorkloadForm";
import { requestEstimate } from "@/lib/client-estimate";
import type { EstimateOption, EstimateResponse } from "@/lib/schemas";
import type { Workload } from "@/lib/types";

const formatINR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function formatCapacity(capacityRps: number | null): string {
  return capacityRps === null
    ? "Unlimited"
    : `${capacityRps.toLocaleString("en-IN")} RPS at target utilisation`;
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function ComparisonCard({ option }: { option: EstimateOption }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
            {option.mode}
          </p>
          <h3 className="mt-1 text-xl font-bold">{option.name}</h3>
        </div>
        <p className="text-right text-2xl font-extrabold tabular-nums text-slate-950">
          {formatINR.format(option.breakdown.total)}
          <span className="block text-xs font-medium text-slate-500">
            per month
          </span>
        </p>
      </div>

      <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-slate-500">Capacity at peak provisioning</dt>
          <dd className="mt-1 font-semibold">
            {formatCapacity(option.capacityRps)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Instances at peak</dt>
          <dd className="mt-1 font-semibold">
            {option.instancesAtPeak === null
              ? "Not applicable"
              : option.instancesAtPeak}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Savings from scaling</dt>
          <dd className="mt-1 font-semibold">
            {option.savingsPercent === null
              ? "Not applicable"
              : `${option.savingsPercent.toFixed(2)}%`}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">SLA breach hours</dt>
          <dd className="mt-1 font-semibold">
            {option.slaBreachHours.length === 0
              ? "None"
              : option.slaBreachHours.map(formatHour).join(", ")}
          </dd>
        </div>
      </dl>

      {option.slaBreachHours.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {option.slaBreachHours.map((hour) => {
            return (
              <li
                key={hour}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900"
              >
                {formatHour(hour)}
              </li>
            );
          })}
        </ul>
      )}

      <details className="mt-5 border-t border-slate-100 pt-4">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">
          View cost breakdown
        </summary>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <dt className="text-slate-500">Compute</dt>
          <dd className="text-right tabular-nums">
            {formatINR.format(option.breakdown.compute)}
          </dd>
          <dt className="text-slate-500">Storage</dt>
          <dd className="text-right tabular-nums">
            {formatINR.format(option.breakdown.storage)}
          </dd>
          <dt className="text-slate-500">Transfer</dt>
          <dd className="text-right tabular-nums">
            {formatINR.format(option.breakdown.transfer)}
          </dd>
        </dl>
        <ul className="mt-3 space-y-1 text-xs leading-5 text-slate-500">
          {option.breakdown.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </details>
    </article>
  );
}

export default function WorkloadComparison() {
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [selectedLeft, setSelectedLeft] = useState("");
  const [selectedRight, setSelectedRight] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analyze(workload: Workload) {
    setIsLoading(true);
    setError(null);

    try {
      const result = await requestEstimate(workload);
      setEstimate(result);
      setSelectedLeft(result.costOptions[0].id);
      setSelectedRight(result.costOptions[1]?.id ?? result.costOptions[0].id);
    } catch (requestError) {
      setEstimate(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The workload could not be estimated.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function optionLabel(option: EstimateOption): string {
    return `${option.name} — ${formatINR.format(option.breakdown.total)}/month`;
  }

  const leftOption = estimate?.costOptions.find(
    (option) => option.id === selectedLeft,
  );
  const rightOption = estimate?.costOptions.find(
    (option) => option.id === selectedRight,
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="font-extrabold tracking-tight">
            DR DOOM
            <span className="ml-2 text-sm font-medium text-slate-500">
              / Compare options
            </span>
          </Link>
          <nav aria-label="Main navigation" className="flex gap-2">
            <Link
              href="/"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-4 focus:ring-teal-100"
            >
              Advisor
            </Link>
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
        <section className="mb-8 max-w-3xl">
          <p className="text-sm font-semibold text-teal-700">
            ABES Cloud / Compare
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-tight">
            Put two options side by side.
          </h1>
          <p className="mt-3 text-lg leading-8 text-slate-600">
            Analyze a workload, then choose any two service options to compare
            monthly cost, capacity, scaling savings, and SLA breaches.
          </p>
        </section>

        {error && (
          <div
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
            role="alert"
          >
            {error}
          </div>
        )}

        <WorkloadForm
          isLoading={isLoading}
          onAnalyze={analyze}
          onEdited={() => {
            setEstimate(null);
            setError(null);
          }}
        />

        {estimate ? (
          <section
            className="mt-8 space-y-5"
            aria-labelledby="comparison-heading"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-teal-700">
                  Workload: {estimate.workloadName}
                </p>
                <h2
                  id="comparison-heading"
                  className="mt-1 text-2xl font-bold"
                >
                  Choose two options
                </h2>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="compare-left" className="field-label">
                  First option
                </label>
                <select
                  id="compare-left"
                  value={selectedLeft}
                  onChange={(event) => {
                    if (event.target.value !== selectedRight) {
                      setSelectedLeft(event.target.value);
                    }
                  }}
                  className="field-control"
                >
                  {estimate.costOptions.map((option) => (
                    <option
                      key={option.id}
                      value={option.id}
                      disabled={option.id === selectedRight}
                    >
                      {optionLabel(option)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="compare-right" className="field-label">
                  Second option
                </label>
                <select
                  id="compare-right"
                  value={selectedRight}
                  onChange={(event) => {
                    if (event.target.value !== selectedLeft) {
                      setSelectedRight(event.target.value);
                    }
                  }}
                  className="field-control"
                >
                  {estimate.costOptions.map((option) => (
                    <option
                      key={option.id}
                      value={option.id}
                      disabled={option.id === selectedLeft}
                    >
                      {optionLabel(option)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {leftOption && rightOption ? (
              <div className="grid gap-4 lg:grid-cols-2" aria-live="polite">
                <ComparisonCard option={leftOption} />
                <ComparisonCard option={rightOption} />
              </div>
            ) : (
              <p role="status" className="rounded-xl bg-white p-5 text-slate-600">
                Select two different options to compare.
              </p>
            )}
          </section>
        ) : (
          <section
            className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-6 text-center"
            aria-live="polite"
          >
            {isLoading ? (
              <p role="status" className="font-medium text-teal-800">
                Estimating all options...
              </p>
            ) : (
              <>
                <p className="font-semibold text-slate-800">
                  Your comparison will appear here
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Submit a workload, then select two options.
                </p>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
