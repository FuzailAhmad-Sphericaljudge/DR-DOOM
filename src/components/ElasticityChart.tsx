"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ScalingSimulationResult } from "@/lib/types";

export default function ElasticityChart({
  simulation,
}: {
  simulation: ScalingSimulationResult;
}) {
  return (
    <figure>
      <figcaption className="sr-only">
        Hourly workload traffic alongside needed and provisioned instance
        counts. Dashed red lines mark SLA breach hours.
      </figcaption>
      <div
        className="h-80 w-full"
        role="img"
        aria-label="Hourly requests per second, needed instances, provisioned instances, and SLA breach markers"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={simulation.hourlyResults}
            margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
          >
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
            <XAxis
              dataKey="hour"
              tickFormatter={(value: number) =>
                `${String(value).padStart(2, "0")}:00`
              }
              minTickGap={18}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              yAxisId="instances"
              allowDecimals={false}
              width={34}
              tick={{ fontSize: 11 }}
            />
            <YAxis
              yAxisId="traffic"
              orientation="right"
              width={42}
              tick={{ fontSize: 11 }}
            />
            <Tooltip
              labelFormatter={(value) =>
                `Hour ${String(value).padStart(2, "0")}:00`
              }
              formatter={(value, name) => [value, name]}
            />
            <Legend />
            <Area
              yAxisId="traffic"
              type="monotone"
              dataKey="rps"
              name="Traffic (RPS)"
              stroke="#0f766e"
              fill="#5eead4"
              fillOpacity={0.22}
            />
            <Line
              yAxisId="instances"
              type="stepAfter"
              dataKey="needed"
              name="Needed instances"
              stroke="#2563eb"
              strokeWidth={2}
              dot={false}
            />
            <Line
              yAxisId="instances"
              type="stepAfter"
              dataKey="provisioned"
              name="Provisioned instances"
              stroke="#0f766e"
              strokeWidth={2}
              dot={false}
            />
            {simulation.slaBreachHours.map((hour) => (
              <ReferenceLine
                key={hour}
                x={hour}
                stroke="#dc2626"
                strokeDasharray="4 3"
                yAxisId="traffic"
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
