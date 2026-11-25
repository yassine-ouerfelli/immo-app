import "dotenv/config";
import { prisma } from "../src/lib/db";

async function main() {
  await prisma.property.deleteMany();
  await prisma.tenant.deleteMany();

  const property = await prisma.property.create({
    data: {
      address: "Lindenstraße 12, 63065 Offenbach am Main",
      normalizedKey: "lindenstrasse 12 63065",
      units: {
        create: {
          label: "EG links",
          normalizedKey: "eg links",
          leases: {
            create: {
              startDate: new Date("2021-04-01"),
              initialRent: 720,
              tenants: { create: { name: "Anna Müller", normalizedName: "anna mueller" } },
              rentChanges: { create: { effectiveFrom: new Date("2025-07-01"), amount: 780 } },
            },
          },
        },
      },
    },
  });
  console.log("Created property", property.id);

  const portfolio = await prisma.property.findMany({
    include: { units: { include: { leases: { include: { tenants: true, rentChanges: true } } } } },
  });
  console.log(JSON.stringify(portfolio, null, 2));

  try {
    await prisma.unit.create({
      data: { label: "Erdgeschoss links", normalizedKey: "eg links", propertyId: property.id },
    });
  } catch (e) {
    console.log("Duplicate rejected:", (e as { code?: string }).code);
  }
}

main().finally(() => prisma.$disconnect());