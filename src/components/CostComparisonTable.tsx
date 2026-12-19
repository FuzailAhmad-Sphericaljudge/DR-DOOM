import type { MonthlyCostBreakdown } from "@/lib/pricing";

export interface CostOption {
  name: string;
  breakdown: MonthlyCostBreakdown;
}

const formatINR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function CostComparisonTable({
  options,
}: {
  options: CostOption[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] border-collapse text-left text-sm">
        <caption className="sr-only">
          Monthly cost comparison for ABES Cloud service options
        </caption>
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <th scope="col" className="px-3 py-3 font-semibold">
              Option
            </th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">
              Compute
            </th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">
              Storage
            </th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">
              Transfer
            </th>
            <th scope="col" className="px-3 py-3 text-right font-semibold">
              Monthly total
            </th>
            <th scope="col" className="px-3 py-3 font-semibold">
              Notes
            </th>
          </tr>
        </thead>
        <tbody>
          {options.map(({ name, breakdown }) => (
            <tr key={name} className="border-b border-slate-100 last:border-0">
              <th
                scope="row"
                className="px-3 py-3 font-semibold text-slate-900"
              >
                {name}
              </th>
              <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                {formatINR.format(breakdown.compute)}
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                {formatINR.format(breakdown.storage)}
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                {formatINR.format(breakdown.transfer)}
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-teal-800">
                {formatINR.format(breakdown.total)}
              </td>
              <td className="max-w-64 px-3 py-3 text-xs leading-5 text-slate-600">
                {breakdown.notes.join(" ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
