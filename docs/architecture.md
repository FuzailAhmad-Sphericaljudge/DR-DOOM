# DR DOOM architecture

```mermaid
flowchart LR
    student["Student browser"]
    github["GitHub public repository"]

    subgraph vercel["Vercel Hobby deployment target (PaaS)"]
        ui["Next.js App Router UI<br/>static and hybrid-rendered pages"]
        routes["Route Handlers<br/>estimate, health, scenarios"]
        advisor["Advisor modules<br/>validation, rules, pricing, elasticity"]
    end

    neon[("Neon Postgres Free target<br/>saved scenarios in JSONB")]
    report["Browser print-to-PDF"]

    student -->|"HTTPS page requests"| ui
    ui -->|"estimate and scenario API requests"| routes
    routes --> advisor
    advisor --> routes
    routes -->|"scenario reads/writes only"| neon
    neon -->|"saved workload"| routes
    routes -->|"JSON responses"| ui
    ui -->|"HTML"| student
    student -->|"window.print()"| report
    github -.->|"optional connected-repo deployment"| vercel
```

The estimate endpoint is stateless and does not access the database. Neon is
used only when saving or loading a scenario. The workload description helper
uses local keyword rules; no prompt or workload data is sent to an AI service.
The deployment target and database require their respective external accounts
and environment configuration.

## Export as PNG

1. Copy the Mermaid diagram above.
2. Open the [Mermaid Live Editor](https://mermaid.live/).
3. Paste the diagram and use **Actions → PNG** to download an image.
