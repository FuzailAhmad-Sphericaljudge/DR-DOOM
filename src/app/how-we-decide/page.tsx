import { RECOMMENDATION_RULES } from "@/lib/recommend";

export default function HowWeDecidePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
        Transparent recommendations
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">How we decide</h1>
      <p className="mt-4 text-zinc-600">
        Each workload is evaluated against service-model and deployment-model
        rules. The matching rules and their reasons are listed below.
      </p>

      <ol className="mt-8 space-y-4">
        {RECOMMENDATION_RULES.map((rule) => (
          <li key={rule.id}>
            <article className="rounded-xl border border-zinc-200 p-5">
              <div className="flex items-center justify-between gap-4">
                <span className="font-mono text-sm font-semibold">{rule.id}</span>
                <span className="text-sm text-zinc-500">
                  {rule.dimension === "service"
                    ? "Service model"
                    : "Deployment model"}
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold">{rule.condition}</h2>
              <p className="mt-2 text-zinc-600">{rule.reason}</p>
              <p className="mt-3 text-sm font-medium">
                Recommendation: {rule.serviceModel ?? rule.deploymentModel}
              </p>
            </article>
          </li>
        ))}
      </ol>
    </main>
  );
}
