import { formatEuro, plural } from "@/lib/format";

type Props = { total: number; knownUnits: number; unclearUnits: number };

// The highlighted blue card: total cold rent per month of all let units
export function RentCard({ total, knownUnits, unclearUnits }: Props) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-brand to-brand-dark p-5 text-white shadow-md shadow-brand/30">
      <p className="text-sm text-white/80">Cold rent per month</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{formatEuro(total)}</p>
      <p className="mt-1 text-xs text-white/80">
        from {plural(knownUnits, "unit")}
        {unclearUnits > 0 && <span className="font-semibold text-amber-200"> · {unclearUnits} unclear</span>}
      </p>
      {/* Decorative bars, like a small chart */}
      <div className="absolute right-5 bottom-5 flex items-end gap-1 opacity-60" aria-hidden="true">
        {[10, 16, 12, 22, 28, 36].map((h, i) => (
          <span key={i} className="w-1.5 rounded-full bg-white" style={{ height: h }} />
        ))}
      </div>
    </div>
  );
}
