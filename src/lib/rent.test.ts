import { describe, expect, it } from "vitest";
import { currentLease, lastRentChange, rentOn } from "./rent";

describe("rentOn", () => {
  const mueller = {
    startDate: "2021-04-01",
    endDate: null,
    initialRent: 720,
    rentChanges: [{ effectiveFrom: "2025-07-01", amount: 780 }],
  };

  it("uses the initial rent before the first increase", () => {
    expect(rentOn(mueller, "2025-06-30")).toBe(720);
  });

  it("uses the increase from its effective date on", () => {
    expect(rentOn(mueller, "2025-07-01")).toBe(780);
    expect(rentOn(mueller, "2026-11-25")).toBe(780);
  });

  it("picks the latest of several increases, whatever order they are stored in", () => {
    const lease = {
      ...mueller,
      rentChanges: [
        { effectiveFrom: "2026-01-01", amount: 800 },
        { effectiveFrom: "2025-07-01", amount: 780 },
      ],
    };
    expect(rentOn(lease, "2025-12-31")).toBe(780);
    expect(rentOn(lease, "2026-01-01")).toBe(800);
  });

  it("returns null from the date of a rent change with an unclear amount, not the old rent", () => {
    const lease = { ...mueller, rentChanges: [{ effectiveFrom: "2025-07-01", amount: null }] };
    expect(rentOn(lease, "2025-06-30")).toBe(720);
    expect(rentOn(lease, "2025-07-01")).toBeNull();
  });

  it("returns null when the rent is unknown", () => {
    expect(rentOn({ ...mueller, initialRent: null, rentChanges: [] }, "2026-01-01")).toBeNull();
  });
});

describe("lastRentChange", () => {
  const mueller = {
    startDate: "2021-04-01",
    endDate: null,
    initialRent: 720,
    rentChanges: [{ effectiveFrom: "2025-07-01", amount: 780 }],
  };

  it("returns the increase with the rent before it", () => {
    expect(lastRentChange(mueller, "2026-11-25")).toEqual({ from: 720, to: 780, effectiveFrom: "2025-07-01" });
  });

  it("ignores increases that do not apply yet", () => {
    expect(lastRentChange(mueller, "2025-06-30")).toBeNull();
  });
});

describe("currentLease", () => {
  const hoffmann = { name: "Hoffmann", startDate: "2018-03-01", endDate: "2025-10-31" };
  const wagner = { name: "Wagner", startDate: "2025-11-01", endDate: null };

  it("returns the lease that runs on the date", () => {
    expect(currentLease([hoffmann, wagner], "2025-10-31")?.name).toBe("Hoffmann");
    expect(currentLease([hoffmann, wagner], "2025-11-01")?.name).toBe("Wagner");
  });

  it("returns null before the first lease (vacant)", () => {
    expect(currentLease([hoffmann, wagner], "2017-01-01")).toBeNull();
  });
});
