import { describe, expect, it } from "vitest";
import { normalizeAddress, normalizeName, normalizeUnit } from "./normalize";

describe("normalizeAddress", () => {
  it("treats all spellings of Lindenstraße 12 as the same building", () => {
    const variants = [
      "Lindenstraße 12, 63065 Offenbach am Main",
      "Lindenstraße 12, 63065 Offenbach",
      "Lindenstr. 12, 63065 Offenbach",
      "Lindenstrasse 12, 63065 Offenbach",
    ];
    for (const v of variants) expect(normalizeAddress(v)).toBe("lindenstrasse 12 63065");
  });

  it("treats Hauptstr. 5 and Hauptstraße 5 as the same building", () => {
    expect(normalizeAddress("Hauptstr. 5, 64283 Darmstadt")).toBe("hauptstrasse 5 64283");
    expect(normalizeAddress("Hauptstraße 5, 64283 Darmstadt")).toBe("hauptstrasse 5 64283");
  });

  it("keeps different buildings apart", () => {
    expect(normalizeAddress("Lindenstraße 12, 63065 Offenbach")).not.toBe(
      normalizeAddress("Lindenstraße 14, 63065 Offenbach"),
    );
  });
});

describe("normalizeUnit", () => {
  it("matches written-out and short floor names", () => {
    expect(normalizeUnit("Erdgeschoss links")).toBe("eg links");
    expect(normalizeUnit("EG links")).toBe("eg links");
    expect(normalizeUnit("1. Obergeschoss links")).toBe("1og links");
    expect(normalizeUnit("1. OG links")).toBe("1og links");
  });

  it("uses the apartment number when there is one", () => {
    expect(normalizeUnit("Wohnung Nr. 1 (Erdgeschoss)")).toBe("whg 1");
    expect(normalizeUnit("Wohnung Nr. 2 (Obergeschoss)")).toBe("whg 2");
    expect(normalizeUnit("Whg. 2")).toBe("whg 2");
  });

  it("keeps left and right apart", () => {
    expect(normalizeUnit("EG links")).not.toBe(normalizeUnit("EG rechts"));
  });
});

describe("normalizeName", () => {
  it("ignores order, umlauts and titles", () => {
    expect(normalizeName("Anna Müller")).toBe("anna mueller");
    expect(normalizeName("Müller, Anna")).toBe("anna mueller");
    expect(normalizeName("Frau Anna Müller")).toBe("anna mueller");
    expect(normalizeName("Herrn Jens Hoffmann")).toBe(normalizeName("Jens Hoffmann"));
  });
});