# Immo App: rental documents in, portfolio out

Upload a landlord's PDFs (leases, rent increases, terminations, notices). The app reads them with AI and builds the
portfolio: **properties → units → current lease with tenant and current cold rent**. Anything uncertain or
contradictory goes into a list of **open issues** instead of being guessed.

Stack: TypeScript · Next.js 16 (App Router, API routes) · React 19 · Tailwind 4 · PostgreSQL 16 · Prisma 7 · Claude (Anthropic API) · Vitest

---

## What the landlord can do

- **Upload** several PDFs at once (drag & drop). Every file shows its own live status (waiting → reading → done),
  and the same file uploaded twice is recognised and skipped.
- **See the portfolio** that is built automatically: properties, their units, and for each unit the current tenant,
  the start of the lease and the **cold rent that applies today**.
- **See the income:** the total cold rent per month at the top of the portfolio, plus the number of properties,
  units (let / vacant) and open issues.
- **Follow the history of each contract:** rent increases ("Increased from 720 € on 01.07.2025"), the previous
  tenant and when their lease ended, end dates of terminated leases.
- **See where every value comes from:** each contract lists its source PDFs (e.g. the Becker lease, its copy and
  the rent increase), the current rent shows the document it comes from ("690 € from Mieterhoehung_Becker_2026.pdf"),
  and documents about a building (the scanned tax notice) are shown on the property. One click opens the PDF.
- **Check open issues:** everything the app could not decide (e.g. two different rents in one lease), filterable by
  kind, with the explanation, the source PDF and a suggested next step.
- **Manage the documents:** open every original PDF, see what the AI recognised and what it cost, and **delete** a
  document; the portfolio and the open issues are recalculated immediately.

---

## How to start the app

**Requirements:** Node.js 20+, Docker Desktop, an Anthropic API key.

```bash
npm install
cp .env.example .env          # then put your ANTHROPIC_API_KEY into .env
docker compose up -d          # PostgreSQL on localhost:5432
npx prisma migrate deploy     # create the tables
npx prisma generate           # generate the Prisma client (src/generated, not committed)
npm run dev                   # http://localhost:3000
```

Then open **Upload**, drop the PDFs (e.g. from `sample-documents/`) and look at **Portfolio** and **Open issues**.

| Command | What it does |
| --- | --- |
| `npm test` | 35 unit tests for the portfolio logic (no database, no AI) |
| `npm run process` | the whole pipeline in the terminal: all PDFs in `sample-documents/` → database → prints the portfolio |
| `npm run process -- --fixtures --reset` | same, but with hand-written extractions instead of the AI (free, for development) |
| `npm run build && npm run start` | production build |

If a page says "Something went wrong": Docker / the database is probably not running (`docker compose up -d`).
For development there is an optional test mode: with `ENABLE_TEST_MODE=true` in `.env`, the upload page shows a
checkbox that replays prepared results for the 10 sample PDFs instead of calling the AI (no cost).
---

## How it works

```
PDF ──▶ AI extraction ──▶ Document row (PDF + extraction JSON)      raw data, never changed
              (Claude)              │
                                    ▼
                     buildPortfolio(all documents)                   plain TypeScript, tested
                                    │
                                    ▼
        Property · Unit · Tenant · Lease · RentChange · OpenIssue    derived data, rebuilt in one transaction
```

1. **Upload:** the browser sends one PDF per request to `POST /api/upload` (so every file gets its own live progress row).
   The file is hashed (SHA-256): the same file uploaded twice is recognised and never paid for twice.
2. **Extract:** Claude reads the PDF (text or scan) and returns JSON in a fixed schema (Zod, structured output).
3. **Rebuild:** after the upload, `POST /api/rebuild` recomputes the whole portfolio from **all** documents.
   That makes the result independent of upload order and finds contradictions between documents.
4. **Show:** the pages read the database directly (Server Components). The current rent is never stored:
   it is calculated for today from the initial rent and the rent changes.

---

## What the AI decides, what my code decides

**"AI extracts, code decides."**

**The AI** only reads one document at a time and reports what is written there:
- document type (`lease`, `rent_increase`, `termination`, `tax_notice`, `other`; it cannot invent other types)
- address of the rented property (not the landlord's or the tenant's old address), unit, tenant names, dates,
  net cold rent (without operating costs, parking, deposit)
- contradictions **inside** one document: then the value stays empty and the AI lists both values with a short
  note, e.g. Yilmaz: "§ 4 says 750 €, the attachment says 780 €". It is told never to choose or calculate a value.
- for unknown documents, one sentence describing what the document is

**My code** (`src/lib/reconcile.ts`, pure functions with tests) decides everything that connects documents:
- what is the same property / unit / tenant despite different spellings
  ("Lindenstr. 12" = "Lindenstraße 12", "EG links" = "Erdgeschoss links", umlauts, word order of names)
- which documents describe the same lease (the Becker copy → one lease with two sources)
- which lease a letter belongs to (exactly one match by property, unit, tenant and date, otherwise an issue)
- end dates, rent increases, the current rent for a given day
- contradictions **between** documents, overlapping leases (a termination is probably missing)
- every open issue, its wording and the suggested next step

Why this split: the AI is very good at reading messy German documents, but its answers can vary. Rules that link
documents must be predictable and testable, so they are code.

---

## Cost per document

Measured on 13 real runs (10 sample documents + extra test documents), model `claude-opus-5-5`
($4 / $20 per million input / output tokens):

| | |
| --- | --- |
| Average | **≈ $0.03 per document** (≈ 5,300 input + 570 output tokens) |
| Range | $0.025 (short letter) – $0.042 (long lease) |
| All 10 sample documents | ≈ $0.35 |

Each document is read **once**; the result is stored and reused for every rebuild, and re-uploading the same file
costs nothing. The cost of every document is shown on the Documents page.
A cheaper model would probably be enough for short letters; I kept one model for consistency.

---

## Results

- **10 sample documents:** 2 properties, 5 units, 6 leases, exactly the expected result. The scanned tax notice is
  read and attached to Hauptstraße 5. The only open issue is the Yilmaz rent (750 € or 780 €?).
- **5 extra unseen documents** (`test-documents/`), generated with AI to see how robust the code is with
  documents it has never seen: a lease for a new property, a rent increase,
  a termination for a tenant without a lease, a utility bill (unknown type) and a rent increase that contradicts
  itself (590 € in the text, 600 € in the table). All were placed correctly or listed as open issues; nothing was
  guessed. This test found two weaknesses, both fixed and covered by tests: contradictions in letters were shown
  as "missing", and a contradictory rent increase kept showing the old rent. Now the current rent is "unclear"
  from the increase's effective date on (560 € before 01.02.2026, then 590 € or 600 €?), never the outdated value.

---

## What I left out, and what I would build next

Extras from the task that are done: scans are processed (the scanned tax notice is read and attached to its
property), every value links to the document it comes from, and the portfolio logic has 35 unit tests.

Left out on purpose ("lieber weniger, dafür richtig"): login, deployment, a date picker ("portfolio as of …").

What I would build next for the landlord:
1. **Decide and correct conflicts in the app:** e.g. choose 750 € or 780 € for Yilmaz, or fix a wrong value.
   Because the portfolio is rebuilt from the documents, a decision must be stored as raw data too: a `Resolution`
   table (issue fingerprint → chosen value, who decided, when) that `buildPortfolio` applies on every rebuild.
   Today an issue goes away only when the documents change: e.g. delete the contradictory document on the
   Documents page and upload a corrected one, or upload the missing lease.
2. **Reminders when a contract ends soon:** a scheduled job checks every day for leases whose end date is near
   (e.g. in 3 months) and notifies the landlord by **email or WhatsApp**, so a unit does not stay empty unnoticed.
   The same automation could remind about upcoming rent increases.

Next steps if this were used by **many landlords with thousands of tenants**:
1. **Accounts:** a `landlordId` on every table, login, and every query scoped to the account.
2. **Background processing:** today the browser tab drives the upload (one request per file). A job queue would let
   large uploads continue when the tab is closed, retry failed AI calls and limit parallel requests.
3. **Incremental rebuild:** the full rebuild is simple and fast for one landlord. With thousands of documents I would
   rebuild only the affected property, and keep stable IDs (today IDs change on every rebuild).
4. **Quality checks:** compare AI output field by field with checked results (`src/lib/__fixtures__/` is a start),
   and add new document types (e.g. utility bills: enum + prompt + one rule in `reconcile.ts`).
5. Store PDFs in object storage instead of the database.

---

## Time spent

About **7 hours**, mostly because I learned Prisma and the Next.js App Router at the same time, which were new to
me. That was one of the best parts of the project.

---

## Project structure

```
src/lib/extraction.ts    AI call, Zod schema, prompt, cost
src/lib/normalize.ts     spelling-independent keys for addresses, units, names
src/lib/reconcile.ts     buildPortfolio(): all rules, no AI, no database   (+ reconcile.test.ts)
src/lib/rent.ts          current rent / current lease for a date           (+ rent.test.ts)
src/lib/rebuild.ts       writes the portfolio to the database in one transaction
src/lib/documents.ts     save (hash), process (AI), delete
src/lib/queries.ts       read side for the pages
src/app/api/             upload, rebuild, documents/[id] (view PDF, delete)
src/app/                 pages: portfolio, issues, upload, documents
src/components/          UI components
scripts/                 process.ts (whole pipeline in the terminal), extract.ts (one AI call)
test-documents/          5 extra unseen test PDFs
```

AI tools were used while building this; I can explain every part of the solution. 🙂
