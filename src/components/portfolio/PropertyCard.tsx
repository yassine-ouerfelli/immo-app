import { BuildingIcon } from "@/components/icons";
import { plural } from "@/lib/format";
import type { PortfolioProperty } from "@/lib/queries";
import { SourceDocuments } from "./SourceDocuments";
import { UnitRow } from "./UnitRow";

export function PropertyCard({ property }: { property: PortfolioProperty }) {
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <BuildingIcon />
          </span>
          <div>
            <h2 className="font-semibold">{property.address}</h2>
            {/* Documents about the building itself, e.g. the property tax notice */}
            <SourceDocuments label="Building documents" documents={property.documents} />
          </div>
        </div>
        <span className="text-sm text-muted">
          {plural(property.units.length, "unit")} · {plural(property.documentCount, "document")}
        </span>
      </header>

      {/* Wide table scrolls sideways on a phone instead of breaking the layout */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-5 py-3 font-medium">Unit</th>
              <th className="px-5 py-3 font-medium">Tenant</th>
              <th className="px-5 py-3 font-medium">Since</th>
              <th className="px-5 py-3 text-right font-medium">Cold rent</th>
            </tr>
          </thead>
          <tbody>
            {property.units.map((u) => (
              <UnitRow key={u.id} unit={u} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
