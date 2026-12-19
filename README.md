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
