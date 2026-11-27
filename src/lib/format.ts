const euroFormat = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

/** 650 → "650,00 €" */
export function formatEuro(amount: number): string {
  return euroFormat.format(amount);
}

/** 0.0314 → "$0.031" */
export function formatUsd(amount: number): string {
  return `$${amount.toFixed(3)}`;
}

const dateTimeFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });

/** Date → "27.11.2026, 14:32" */
export function formatDateTime(date: Date): string {
  return dateTimeFormat.format(date);
}

const docTypeLabels: Record<string, string> = {
  lease: "Lease",
  rent_increase: "Rent increase",
  termination: "Termination",
  tax_notice: "Tax notice",
  other: "Other document",
};

/** "rent_increase" → "Rent increase" */
export function formatDocType(docType: string | null): string {
  return docType ? (docTypeLabels[docType] ?? docType) : "Not read yet";
}

/** 1, "unit" → "1 unit" · 3, "unit" → "3 units" · 2, "property", "properties" → "2 properties" */
export function plural(count: number, word: string, pluralWord = `${word}s`): string {
  return `${count} ${count === 1 ? word : pluralWord}`;
}

/** "2025-11-01" → "01.11.2025" */
export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}.${month}.${year}`;
}
