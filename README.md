# DR DOOM

## 1. Project overview

DR DOOM helps Fuzail Ahmad (2500320100495) compare cloud costs, service models, deployments, and scaling.

## 2. System parameters from the PDF

Values below match the project configuration supplied for this build; the
single source of truth is [`src/config.ts`](./src/config.ts).

| Parameter | Value |
| --- | ---: |
| Target utilization | 70% |
| Minimum instances | 1 |
| Scale-up delay | 1 hour |
| Billing month | 720 hours |
| Reserved IaaS discount | 40%, billed for all 720 hours |
| On-prem amortization period | 36 months |
| Bursty-traffic threshold | 2× |

**Fictional ABES Cloud rate card (INR):**

| Option | Rate | Capacity |
| --- | ---: | ---: |
| IaaS Small (2 vCPU, 4 GB) | ₹4/hour | 100 RPS |
| IaaS Medium (4 vCPU, 8 GB) | ₹8/hour | 200 RPS |
| IaaS Large (8 vCPU, 16 GB) | ₹16/hour | 400 RPS |
| PaaS app instance | ₹6/hour | 150 RPS |
| SaaS subscription | ₹150/user/month | Unlimited |
| On-prem Large server | ₹240,000 purchase + ₹3,000/month upkeep | 400 RPS |
| Storage | ₹2/GB-month | — |
| Data transfer out | ₹5/GB | — |

Inputs are bounded to 10,000,000 users, 1,000,000 peak RPS, and 1,000,000 GB
each for storage and monthly data-out. Zero users and negative values are
rejected with field-specific errors; zero RPS and a zero-traffic curve are
valid and retain the configured minimum instance.

## 3. Technical architecture

| Piece | Service model | What it does and why |
| --- | --- | --- |
| Frontend: Next.js App Router, React, Tailwind, Recharts | PaaS (Vercel Hobby deployment target) | Managed build, HTTPS, CDN delivery, and static/hybrid page rendering when deployed. |
| Backend: Next.js Route Handlers | PaaS (Vercel Functions deployment target) | Stateless estimate, validation, health, keyword-autofill, and scenario API requests; platform scales function instances. |
| Database: Neon Postgres | PaaS / managed DBaaS | Serverless Postgres for saved scenario records when `DATABASE_URL` is configured; compute can scale to zero. |
| Scenario storage | PaaS database storage | Workload JSON is stored in Neon `jsonb`; the app does not depend on local disk or server memory. |
| Source repository: GitHub | SaaS | Stores the public source; it can be connected to Vercel for commit-triggered deployments. |
| PDF export | Browser capability | `window.print()` lets the user save the report as PDF without a PDF server or paid library. |

The deployed application is PaaS; IaaS, PaaS, and SaaS are options the advisor
recommends for a user's workload, not separate infrastructure provisioned by
this project. The parser is local keyword logic and sends no text to an AI
provider. See the [Mermaid architecture diagram](./docs/architecture.md).

## 4. Proof of zero cost

| Service used | Free tier used | Current included allowance |
| --- | --- | --- |
| Vercel hosting | Hobby deployment target | $0/month; includes 1M CDN requests and 100 GB monthly data transfer. |
| Neon database | Free database target | $0/month; 100 CU-hours/project, 1 GB/project storage, and 5 GB/project public transfer. |
| GitHub source repository | Public repository on GitHub Free | $0 for this public source repository. |

The application uses no paid AI inference, paid PDF service, object-storage
service, or additional hosted backend. Dependencies are installed from the npm
registry; local PDF creation uses the browser.

**Owner confirmation:** No payment card was entered for the services used by
this project. Free-tier quotas and terms can change; stay within the linked
plan limits. A live deployment URL was not provided, so deployed usage and
billing dashboards have not been independently verified.

Sources: [Vercel pricing](https://vercel.com/pricing) ·
[Neon pricing](https://neon.com/pricing).

## 5. Scaling to 800 simultaneous students

800 people opening the site is different from 800 sustained API requests per
second. Static assets are delivered through Vercel's CDN. Each estimate request
is stateless, processes a 24-hour curve, and does not query Neon; Vercel
Functions can automatically scale concurrency based on demand.

The first likely constraint is the Vercel Hobby plan's available function and
network usage, not application memory shared between users. Vercel documents
automatic function concurrency scaling, but the plan does not guarantee a
specific burst of 800 users; actual capacity depends on request duration,
traffic shape, and current account limits. If all 800 students save or open
scenarios, Neon Free compute, storage, network, or database request capacity may
be the next constraint. Scenario database operations retry once; persistent
database failure returns `503`. Estimates remain independent of Neon.

For a real evaluation, load-test the deployed project with the expected request
mix and check current [Vercel Function limits](https://vercel.com/docs/functions/limitations)
and [Neon Free limits](https://neon.com/pricing). A larger plan or architecture
change may be required if measured traffic exceeds free-tier allowances; this
project does not promise that 800 simultaneous requests always succeed.

## 6. Setup and API

**Run locally (Node.js 24 and npm):**

```powershell
npm install
Copy-Item .env.example .env.local
# Edit .env.local, then:
npm run dev
```

Set `DATABASE_URL` before using scenario persistence. Then initialize and seed
the database:

```powershell
npm run db:migrate
npm run db:seed
```

| Environment variable | Purpose |
| --- | --- |
| `ROLL_NO` | Student roll number returned by the health endpoint. |
| `DATABASE_URL` | Neon Postgres connection string for saved scenarios. |

Vercel provides `VERCEL_GIT_COMMIT_SHA` automatically for deployments; do not
add it manually. It is not listed in `.env.example`. The optional Hugging Face
token is not used. Do not commit `.env.local`.

**API endpoints:**

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Rewrite to the health API; returns `roll_no`, `problem: 2`, and deployment `commit` (`local` outside Vercel). |
| `GET /api/health` | Health JSON endpoint. |
| `POST /api/estimate` | Validates a workload; returns recommendation, nine standard cost options, mixed-plan optimization, and 24-hour simulation. Invalid input returns `400` with field issues. |
| `POST /api/describe-workload` | Accepts `{ "description": "..." }`; returns a preset/keyword-filled workload for review. No external AI request. |
| `POST /api/scenarios` | Saves `{ "name": "optional", "workload": { ... } }`; returns a short scenario ID. Requires `DATABASE_URL`. |
| `GET /api/scenarios/[id]` | Loads a saved workload and recalculates its current estimate. |

Both health paths return the same JSON shape:

```json
{
  "roll_no": "2500320100495",
  "problem": 2,
  "commit": "<VERCEL_GIT_COMMIT_SHA or local>"
}
```

The workload curve must contain 24 multipliers from `0` to `1`. For example:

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

Other page routes are `GET /`, `GET /compare`, `GET /how-we-decide`, and
`GET /scenario/[id]`. `npm run verify` runs lint, tests, and the production
build.

## 7. Important links

- **Live demo:** [https://dr-doom-dusky.vercel.app](https://dr-doom-dusky.vercel.app).
- **Health:** [https://dr-doom-dusky.vercel.app/health](https://dr-doom-dusky.vercel.app/health); verified to return the deployed commit SHA.
- **GitHub repository:** [FuzailAhmad-Sphericaljudge/DR-DOOM](https://github.com/FuzailAhmad-Sphericaljudge/DR-DOOM).
- **Demo video:** Not provided yet.

## 8. Declaration

I, Fuzail Ahmad, declare this is my project and I accept responsibility for its
final implementation. AI tools used for assistance: GitHub Copilot and Claude.
The code was reviewed and tested; the workload autofill itself uses keyword
rules and no hosted AI model.
