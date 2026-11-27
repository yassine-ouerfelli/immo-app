import { rebuildPortfolio } from "@/lib/rebuild";

// Called once after all files of an upload are processed
export async function POST() {
  const plan = await rebuildPortfolio();

  const units = plan.properties.flatMap((p) => p.units);
  return Response.json({
    properties: plan.properties.length,
    units: units.length,
    leases: units.flatMap((u) => u.leases).length, //[ A, B, C, D, E ]        // one flat list
    issues: plan.issues.length,
  });
}