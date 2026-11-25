import { describe, expect, it } from "vitest";
import { currentLease, parseIsoDate, rentOn } from "./rent";

const d = (s: string) => parseIsoDate(s)!;

describe("rentOn", () => {
  const mueller = {
    startDate: d("2021-04-01"),
    endDate: null,
    initialRent: 720,
    rentChanges: [{ effectiveFrom: d("2025-07-01"), amount: 780 }],
  };

  it("uses the initial rent before the first increase", () => {
    expect(rentOn(mueller, d("2025-06-30"))).toBe(720);
  });

  it("uses the increase from its effective date on", () => {
    expect(rentOn(mueller, d("2025-07-01"))).toBe(780);
    expect(rentOn(mueller, d("2026-11-25"))).toBe(780);
  });

  it("picks the latest of several increases, whatever order they are stored in", () => {
    const lease = {
      ...mueller,
      rentChanges: [
        { effectiveFrom: d("2026-01-01"), amount: 800 },
        { effectiveFrom: d("2025-07-01"), amount: 780 },
      ],
    };
    expect(rentOn(lease, d("2025-12-31"))).toBe(780);
    expect(rentOn(lease, d("2026-01-01"))).toBe(800);
  });

  it("returns null when the rent is unknown", () => {
    expect(rentOn({ ...mueller, initialRent: null, rentChanges: [] }, d("2026-01-01"))).toBeNull();
  });
});

describe("currentLease", () => {
  const hoffmann = { name: "Hoffmann", startDate: d("2018-03-01"), endDate: d("2025-10-31") };
  const wagner = { name: "Wagner", startDate: d("2025-11-01"), endDate: null };

  it("returns the lease that runs on the date", () => {
    expect(currentLease([hoffmann, wagner], d("2025-10-31"))?.name).toBe("Hoffmann");
    expect(currentLease([hoffmann, wagner], d("2025-11-01"))?.name).toBe("Wagner");
  });

  it("returns null before the first lease (vacant)", () => {
    expect(currentLease([hoffmann, wagner], d("2017-01-01"))).toBeNull();
  });
});

describe("parseIsoDate", () => {
  it("rejects impossible or badly formatted dates", () => {
    expect(parseIsoDate("2025-02-30")).toBeNull();
    expect(parseIsoDate("01.07.2025")).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });
});
