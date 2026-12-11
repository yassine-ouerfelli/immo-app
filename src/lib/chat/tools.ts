
import { getPortfolio } from "../queries";


export const getLeasesTool = {
  name: "get_leases",
  description:
    "Returns every rental unit in the landlord's portfolio as a list: property address, unit label, " +
    "current tenants, lease start and end date, current monthly cold rent in euros, and the document " +
    "that rent comes from. A unit with no tenants is vacant; an end date of null means the lease has no end date. " +
    "Use it for questions about tenants, leases, end dates, rents, total rent or vacant units. " +
    "It does not contain open issues or the text of the documents. "+
    "A current rent of null means the rent is unclear (for example, the documents contradict each other); " +
    "say so and don't treat it as 0. It is listed as an open issue. ",
  input_schema: { type: "object" as const, properties: {} },
};
export async function getLeases() {
  const portfolio = await getPortfolio();
  return portfolio.flatMap((p) =>
    p.units.map((u) => ({
      address: p.address,
      unit: u.label,
      tenants: u.current?.tenants ?? [],
      startDate: u.current?.startDate ?? null,
      endDate: u.current?.endDate ?? null,
      currentRent: u.current?.rent ?? null,
      rentSource: u.current?.rentSource?.filename ?? null,
    })),
  );
}