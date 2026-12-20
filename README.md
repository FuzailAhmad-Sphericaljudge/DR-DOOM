# DR DOOM

A cloud service-model and cost advisor for startup workloads. DR DOOM will
recommend cloud service and deployment models, compare estimated monthly costs
using the fictional ABES Cloud rate card, and simulate 24 hours of auto-scaling.

## Local development

Requires Node.js 24 and npm.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The health endpoint is
available at `/api/health` and `/health`.

## Cloud model configuration

System parameters and the complete fictional ABES Cloud rate card are defined
in [`src/config.ts`](./src/config.ts). Keep pricing, capacity, utilisation,
instance-count, and scaling-delay values there rather than duplicating them in
application code. The workload presets are in [`src/lib/presets.ts`](./src/lib/presets.ts);
each 24-hour traffic-curve value is a multiplier of that workload's `peakRps`.

## Workload advisor

The home page lets you load the college ERP or food-delivery preset, edit the
workload and hourly traffic curve, and compare model recommendations and monthly
cost options. Results include a PaaS-based elasticity chart with scale-up-delay
breach hours highlighted. Inputs stay in the page unless you choose **Save
scenario**.
The results also include cumulative on-prem cash costs versus the lowest
monthly cloud option through the configured amortization horizon, with the
first on-prem break-even month marked when one exists.
An optimized mixed IaaS plan reserves a base count and adds on-demand capacity
for peaks. Its monthly total and savings are included in the estimate response
alongside the nine standard cost options.
Use **Print or save as PDF** in a result to export the report from the browser's
print dialog; choose **Save as PDF** as the destination.

The form's plain-English autofill uses the app's validated keyword parser and
existing presets. It makes no external inference request and needs no API key.
`POST /api/describe-workload` accepts `{ "description": "..." }` and returns
the suggested workload plus a notice to review the filled values.

## Estimate API

`POST /api/estimate` accepts a workload JSON object. The 24 traffic-curve values
are multipliers from `0` to `1` of `peakRps`.

```json
{
  "name": "Example app",
  "users": 250,
  "peakRps": 80,
  "workloadCategory": "standard-web-app",
  "hourlyTrafficCurve": [
    0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
    0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
    0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
    0.5, 0.5, 0.5, 0.5, 0.5, 0.5
  ],
  "storageGB": 40,
  "dataOutGB": 90,
  "needsOsControl": false,
  "dataMustStayOnCampus": false,
  "sharedWithColleges": false
}
```

The response contains the recommendation, all nine cost options with their
breakdowns and capacity/savings/SLA summaries, plus a complete 24-hour PaaS
reference simulation. A shortened response example:

```json
{
  "workloadName": "Example app",
  "recommendation": {
    "serviceModel": "PaaS",
    "deploymentModel": "public",
    "reason": "PaaS is the default for workloads without a specific OS-control or business-function signal. Public deployment is the default when no campus or community constraint applies.",
    "firedRuleIds": ["R7", "R8"]
  },
  "costOptions": [
    {
      "id": "iaas-small-on-demand",
      "name": "IaaS Small · on-demand",
      "mode": "elastic",
      "breakdown": {
        "compute": 2880,
        "storage": 80,
        "transfer": 450,
        "total": 3410,
        "notes": [
          "Repeats the simulated 24-hour traffic curve for the billing month.",
          "No scale-up delay breaches in the daily traffic curve."
        ]
      },
      "capacityRps": 70,
      "instancesAtPeak": 1,
      "savingsPercent": 0,
      "slaBreachHours": []
    }
  ],
  "hourlySimulation": {
    "hourlyResults": [
      {
        "hour": 0,
        "rps": 40,
        "needed": 1,
        "provisioned": 1,
        "shortfall": 0,
        "cost": 6
      }
    ],
    "totalCostWithScaling": 144,
    "staticPeakCost": 144,
    "savingsPercent": 0,
    "slaBreachHours": []
  }
}
```

The example shortens the arrays: the actual response includes all nine
`costOptions` and 24 `hourlyResults`. Invalid JSON or workload fields return
HTTP 400 with an `error` and, for field validation, an `issues` array.

## Saved scenarios

Set `DATABASE_URL` in `.env.local` to your Neon Postgres connection string. The
same variable must be configured in Vercel project settings. Apply the
idempotent table migration and seed the two example scenarios with:

```bash
npm run db:migrate
npm run db:seed
```

`POST /api/scenarios` saves a workload and returns its shareable ID. The name
defaults to `workload.name`; a custom name is optional.

```json
{
  "name": "Campus ERP",
  "workload": {
    "name": "College ERP",
    "users": 1200,
    "peakRps": 180,
    "hourlyTrafficCurve": [0.05, 0.04, 0.04, 0.04, 0.05, 0.08, 0.18, 0.42, 0.75, 0.92, 0.96, 1, 0.85, 0.8, 0.88, 0.96, 0.9, 0.62, 0.38, 0.26, 0.18, 0.12, 0.08, 0.06],
    "storageGB": 250,
    "dataOutGB": 500,
    "needsOsControl": false,
    "dataMustStayOnCampus": true
  }
}
```

On success, the API returns `201` with an ID such as
`"4a89e302bd17"`, the scenario name, and its creation time. Open
`/scenario/{id}` to view or share the saved workload and its current estimate.
The seed command creates two fixed-ID sample scenarios from the existing
workload presets; rerunning it updates those samples without creating
duplicates. `GET /api/scenarios/{id}` returns the
saved workload, recommendation, cost options, and hourly simulation. Invalid
input returns `400`, an unknown ID returns `404`, and unavailable Neon storage
returns `503`. Database operations retry once after a short delay.

## Deploy to Vercel

1. Push this repository to GitHub and make the repository public in
   **Settings → General → Change repository visibility** if needed.
   ```bash
   git push -u origin main
   ```
2. In Vercel, select **Add New → Project**, import the GitHub repository, and
   keep the detected Next.js framework and repository-root directory.
3. Add `ROLL_NO` and `DATABASE_URL` under the project's environment variables.
   Set them for the deployment environments you use, then redeploy. Vercel
   provides `VERCEL_GIT_COMMIT_SHA` automatically; it is not a variable to add
   yourself.

For local development, copy `.env.example` to `.env.local` and fill in the
values. Never commit `.env.local` or other secrets.
