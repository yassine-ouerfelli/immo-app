
/** Lowercase, ä→ae, ö→oe, ü→ue, ß→ss, remove accents. */
export function foldText(input: string): string {
  return input
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
export function normalizeAddress(address: string): string {
  let s = foldText(address);
  s = s.replace(/str\b\.?/g, "strasse");      // "lindenstr." → "lindenstrasse"
  const postcode = s.match(/\b\d{5}\b/)?.[0] ?? "";
  const street = s.split(",")[0].replace(/\b\d{5}\b.*/, "");
  const streetKey = street
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/(\d+)\s+([a-z])\b/g, "$1$2")     // "12 a" → "12a"
    .replace(/\s+/g, " ")
    .trim();
  return [streetKey, postcode].filter(Boolean).join(" ");
}
/**
 * "Erdgeschoss links"             → "eg links"
 * "1. Obergeschoss links"         → "1og links"
 * "Wohnung Nr. 2 (Obergeschoss)"  → "whg 2"
 */
export function normalizeUnit(label: string): string {
  let s = foldText(label);

  // A numbered apartment: the number is the identity, the floor in brackets is extra info.
  const numbered = s.match(/\b(?:wohnung|whg)\.?\s*(?:nr\.?\s*)?(\d+)/);
  if (numbered) return `whg ${numbered[1]}`;

  s = s
    .replace(/\berdgeschoss\b/g, "eg")
    .replace(/\bobergeschoss\b/g, "og")
    .replace(/\bdachgeschoss\b/g, "dg")
    .replace(/\bunter?geschoss\b/g, "ug")
    .replace(/\bsouterrain\b/g, "ug")
    .replace(/(\d+)\s*\.?\s*(og|ug)\b/g, "$1$2") // "1. og" → "1og"
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s;
}

/**
 * "Anna Müller"      → "anna mueller"
 * "Müller, Anna"     → "anna mueller"
 * "Frau Anna Müller" → "anna mueller"
 */
export function normalizeName(name: string): string {
  let s = foldText(name);
  if (s.includes(",")) {
    const [last, first] = s.split(",", 2);
    s = `${first} ${last}`;
  }
  return s
    .replace(/\b(herr|herrn|frau|dr|prof)\b\.?/g, " ")
    .replace(/[^a-z \-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}