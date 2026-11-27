import { connection } from "next/server";
import { getPortfolio } from "@/lib/queries";
import { PropertyCard } from "./PropertyCard";

export async function PortfolioList() {
  // Run only on a real request, never prerendered: data changes with every upload
  await connection();
  const properties = await getPortfolio();

  if (properties.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line bg-white p-10 text-center text-sm text-muted">
        No properties yet. Upload some documents first.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {properties.map((p) => (
        <PropertyCard key={p.id} property={p} />
      ))}
    </div>
  );
}
