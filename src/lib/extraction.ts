// this file responsble for talking to ai 
// the ai job is to read and extract data and not to take decision
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const DocType = z.enum(["lease", "rent_increase", "termination", "tax_notice", "other"]);


const Evidence = z.object({
  field: z.string().describe("Which field this quote supports, e.g. coldRent or leaseStart"),
  quote: z.string().describe("The exact sentence or table row from the document, copied word for word"),
});

const Conflict = z.object({
  field: z.string().describe("Which field has conflicting values, e.g. coldRent"),
  values: z.array(z.string()).describe("Every different value found, as written in the document"),
  note: z.string().describe("Where each value appears, e.g. '§ 4 says 750, attachment says 780'"),
});

export const ExtractionSchema = z.object({
  docType: DocType,
  propertyAddress: z
    .string()
    .nullable()
    .describe("Address of the RENTED property: street, house number, postcode, city"),
  unitLabel: z
    .string()
    .nullable()
    .describe("The apartment as written, e.g. 'EG links', 'Erdgeschoss links', 'Wohnung Nr. 2 (Obergeschoss)'"),
  tenantNames: z.array(z.string()).describe("Full names of all tenants, without Herr/Frau"),
  leaseStart: z.string().nullable().describe("Start of the lease, YYYY-MM-DD"),
  leaseEnd: z.string().nullable().describe("End of the lease, YYYY-MM-DD; null if open-ended"),
  coldRent: z
    .number()
    .nullable()
    .describe("Monthly net cold rent (Nettokaltmiete) of the apartment in euros, from a lease"),
  newColdRent: z.number().nullable().describe("The NEW monthly net cold rent, from a rent increase"),
  effectiveFrom: z.string().nullable().describe("Date the new rent applies from, YYYY-MM-DD"),
  conflicts: z.array(Conflict).describe("Fields where the document itself gives different values"),
  evidence: z.array(Evidence).describe("One quote per extracted value"),
  notes: z.string().nullable().describe("Anything unclear that a human should know"),
});

export type Extraction = z.infer<typeof ExtractionSchema>;

// ai instruction

const SYSTEM_PROMPT = `You read German rental documents for a landlord and extract facts as JSON.

Document types:
- lease: a rental contract (Mietvertrag)
- rent_increase: a letter changing the rent of an existing lease (Mieterhöhung)
- termination: a notice or confirmation that a lease ends (Kündigung, Kündigungsbestätigung)
- tax_notice: an official notice about the building, e.g. Grundsteuerbescheid
- other: anything else

Rules:
- propertyAddress is the address of the RENTED property. Never use the landlord's address
  (Vermieter) or the tenant's previous address (bisher wohnhaft). In letters, the property
  address is usually the tenant's current postal address.
- coldRent / newColdRent is ONLY the net cold rent of the apartment (Nettokaltmiete).
  Do not add operating costs (Betriebskosten), parking spaces (Stellplatz) or deposit (Kaution).
- Dates must be YYYY-MM-DD. Amounts are plain numbers in euros (720, not "720,00 €").
- If a value is not in the document, use null. Never guess or calculate a value.
- If the document gives different values for the same thing in different places
  (for example the rent in the text and in an attachment), set that field to null
  and add an entry to conflicts with every value. Do not choose one.
- A copy of a document (e.g. marked "KOPIE") is extracted like the original.
- If docType is other, write one short sentence in notes saying what the document is
  (e.g. "Utility bill (Nebenkostenabrechnung) for Lindenstraße 12, 2025").
- For every value you extract, add an evidence entry with the exact quote it came from.`;

// ─────────────────────────────────────────────
// 3. Cost tracking (USD per million tokens)
// ─────────────────────────────────────────────

export const MODEL = "claude-opus-5-5";

const PRICES_PER_MILLION: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  // Used only if the server-side fallback answers instead of the main model:
  "claude-opus-5": { input: 5, output: 25 },
  "claude-opus-4-8": { input: 5, output: 25 },
};

export function calculateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = PRICES_PER_MILLION[model] ?? PRICES_PER_MILLION[MODEL];
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}

// ─────────────────────────────────────────────
// 4. The call itself
// ─────────────────────────────────────────────

export type ExtractionResult = {
  extraction: Extraction;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
};


// Created on first use, not when the file is imported. That way, code that only needs the
// types or the cost function (tests, the UI) works without an ANTHROPIC_API_KEY.
let client: Anthropic | null = null;
function getClient(): Anthropic {
  client ??= new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  return client;
}

export async function extractDocument(pdf: Buffer): Promise<ExtractionResult> {
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    output_config: {
      effort: "medium",
      format: betaZodOutputFormat(ExtractionSchema),
    },
    // If the model declines a request for safety reasons (very unlikely for
    // rental documents), the API retries on a fallback model automatically.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [
      {
        role: "user",
        content: [
          {
            // Claude reads text PDFs and scans alike, so the scan needs no separate OCR.
            type: "document",
            source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") },
          },
          { type: "text", text: "Extract the facts from this document." },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("The AI declined to read this document");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("The AI answer was cut off (max_tokens reached)");
  }
  if (!response.parsed_output) {
    throw new Error("The AI answer did not match the expected JSON shape");
  }

  const inputTokens =
    response.usage.input_tokens +
    (response.usage.cache_creation_input_tokens ?? 0) +
    (response.usage.cache_read_input_tokens ?? 0);
  const outputTokens = response.usage.output_tokens;

  return {
    extraction: response.parsed_output,
    model: response.model,
    inputTokens,
    outputTokens,
    costUsd: calculateCostUsd(response.model, inputTokens, outputTokens),
  };
}