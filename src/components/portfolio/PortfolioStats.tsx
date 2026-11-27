import { connection } from "next/server";
import { AlertIcon, BuildingIcon, GridIcon } from "@/components/icons";
import { getIssueCount, getPortfolio } from "@/lib/queries";
import { RentCard } from "./RentCard";
import { StatCard } from "./StatCard";

export async function PortfolioStats() {
  await connection();
  const [properties, issueCount] = await Promise.all([getPortfolio(), getIssueCount()]);

  const units = properties.flatMap((p) => p.units);
  const letUnits = units.filter((u) => u.current !== null);
  const knownRent = letUnits.filter((u) => u.current?.rent != null);
  const totalRent = knownRent.reduce((sum, u) => sum + (u.current?.rent ?? 0), 0);
  const vacant = units.length - letUnits.length;

  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Properties" value={properties.length} icon={<BuildingIcon />} />
      <StatCard
        label="Units"
        value={units.length}
        hint={vacant === 0 ? "All let" : `${letUnits.length} let · ${vacant} vacant`}
        icon={<GridIcon />}
      />
      <StatCard
        label="Open issues"
        value={issueCount}
        hint={issueCount > 0 ? "Review →" : "Nothing to check"}
        icon={<AlertIcon />}
        tone={issueCount > 0 ? "danger" : "default"}
        href="/issues"
      />
      <RentCard total={totalRent} knownUnits={knownRent.length} unclearUnits={letUnits.length - knownRent.length} />
    </div>
  );
}
