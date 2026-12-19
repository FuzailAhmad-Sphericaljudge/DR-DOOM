import type { RecommendationResult } from "@/lib/types";

export default function RecommendationCard({
  workloadName,
  recommendation,
}: {
  workloadName: string;
  recommendation: RecommendationResult;
}) {
  return (
    <section
      className="rounded-3xl bg-slate-950 p-6 text-white shadow-sm sm:p-8"
      aria-labelledby="recommendation-heading"
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-teal-300">
        Recommendation for {workloadName}
      </p>
      <h2 id="recommendation-heading" className="sr-only">
        Recommended cloud service and deployment model
      </h2>
      <div className="mt-4 flex flex-wrap gap-3">
        <span className="rounded-full bg-teal-400/15 px-4 py-2 text-lg font-bold text-teal-200">
          {recommendation.serviceModel}
        </span>
        <span className="rounded-full bg-white/10 px-4 py-2 text-lg font-bold">
          {recommendation.deploymentModel}
        </span>
      </div>
      <p className="mt-5 max-w-3xl leading-7 text-slate-200">
        {recommendation.reason}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-400">Rules applied:</span>
        {recommendation.firedRuleIds.map((ruleId) => (
          <span
            key={ruleId}
            className="rounded-md border border-slate-700 px-2 py-1 font-mono text-xs text-teal-200"
          >
            {ruleId}
          </span>
        ))}
      </div>
    </section>
  );
}
