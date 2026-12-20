"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EstimateOption } from "@/lib/schemas";
import { buildBreakEvenProjection } from "@/lib/break-even";

interface BreakEvenChartProps {
  cloudOption: Pick<EstimateOption, "name" | "breakdown">;
  onPremOption: EstimateOption;
}

const formatINR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function BreakEvenChart({
  cloudOption,
  onPremOption,
}: BreakEvenChartProps) {
  const projection = buildBreakEvenProjection(
    cloudOption.breakdown.total,
    onPremOption.instancesAtPeak ?? 1,
    onPremOption.breakdown.storage + onPremOption.breakdown.transfer,
  );

  return (
    <figure>
      <figcaption className="sr-only">
        Cumulative cash cost of the lowest-monthly-cost cloud option compared
        with on-premises ownership over the configured amortization period.
      </figcaption>
      <div
        className="h-80 w-full"
        role="img"
        aria-label={`Cumulative cost comparison between ${cloudOption.name} and on-premises`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={projection.points}
            margin={{ top: 8, right: 12, bottom: 4, left: 8 }}
          >
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
            <XAxis
              dataKey="month"
              type="number"
              domain={[0, "dataMax"]}
              tick={{ fontSize: 11 }}
              label={{
                value: "Month",
                position: "insideBottom",
                offset: -2,
              }}
            />
            <YAxis
              width={74}
              tick={{ fontSize: 11 }}
              tickFormatter={(value: number) => `₹${Math.round(value / 1000)}k`}
            />
            <Tooltip
              labelFormatter={(value) => `Month ${String(value)}`}
              formatter={(value, name) => [
                formatINR.format(Number(value)),
                name,
              ]}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="onPremCumulativeCost"
              name="On-prem cumulative"
              stroke="#0f766e"
              strokeWidth={3}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="cloudCumulativeCost"
              name={`${cloudOption.name} cumulative`}
              stroke="#2563eb"
              strokeWidth={3}
              dot={false}
            />
            {projection.breakEvenMonth !== null && (
              <ReferenceLine
                x={projection.breakEvenMonth}
                stroke="#d97706"
                strokeDasharray="5 4"
                label={{
                  value: `Break-even · month ${projection.breakEvenMonth}`,
                  fill: "#92400e",
                  fontSize: 11,
                  position: "insideTopRight",
                }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        On-prem includes the full purchase price up front, plus monthly power
        and upkeep. Cloud repeats the lowest monthly cloud estimate. Both
        include the same workload storage and transfer charges.
      </p>
      <p className="mt-2 text-sm font-semibold text-slate-800" role="status">
        {projection.breakEvenMonth === null
          ? `On-prem does not become cheaper within ${projection.points.length - 1} months.`
          : `On-prem first becomes cheaper in month ${projection.breakEvenMonth}.`}
      </p>
    </figure>
  );
}
