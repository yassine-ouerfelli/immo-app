# Immo App: rental documents in, portfolio out

Upload a landlord's PDFs (leases, rent increases, terminations, notices). The app reads them with AI and builds the
portfolio: **properties → units → current lease with tenant and current cold rent**. Anything uncertain or
contradictory becomes an **open issue** instead of a guess.

Stack: TypeScript · Next.js 16 · React 19 · Tailwind 4 · PostgreSQL 16 · Prisma 7 · Claude (Anthropic API) · Vitest

---

## Demo Video

**https://drive.google.com/drive/folders/1bDxNaDmxQhot-cNMuWEyx-FMVjpJo2bM?usp=sharing**

---

## Features

- **Upload** many PDFs at once (drag & drop) with a live status per file. The same file twice is skipped.
- **Portfolio:** properties, units, current tenant, lease start/end and the **cold rent valid today**, plus totals
  (monthly rent, units let / vacant, open issues) and the history (rent increases, previous tenants).
- **Sources:** every lease lists its PDFs, the current rent shows the document it comes from
  ("690 € from Mieterhoehung_Becker_2026.pdf"), building documents (the scanned tax notice) appear on the property.
  One click opens the PDF.
- **Open issues:** everything the app could not decide, filterable by kind, with explanation, source PDF and next step.
- **Documents:** see what the AI recognised and what it cost; **delete** a document and the portfolio is recalculated.

---

## How to start

**Requirements:** Node.js 20+, Docker Desktop, an Anthropic API key.

```bash
npm install
cp .env.example .env          # put your ANTHROPIC_API_KEY into .env
docker compose up -d          # PostgreSQL on localhost:5432
npx prisma migrate deploy     # create the tables
npx prisma generate           # generate the Prisma client
npm run dev                   # http://localhost:3000
```

Open **Upload**, drop the PDFs from `sample-documents/` (or `test-documents/`), then look at **Portfolio** and **Open issues**.

| Command | What it does |
| --- | --- |
| `npm test` | 35 unit tests for the portfolio logic (no database, no AI) |
| `npm run process` | whole pipeline in the terminal for `sample-documents/` |
| `npm run build && npm run start` | production build |

"Something went wrong" on a page usually means the database is not running (`docker compose up -d`).
Optional for development: `ENABLE_TEST_MODE=true` in `.env` shows a checkbox on the upload page that replays
prepared results for the 10 sample PDFs instead of calling the AI (no cost).

---

## How it works

```
PDF ──▶ AI extraction ──▶ Document (PDF + JSON)          raw data, never changed
                               │
                               ▼
                  buildPortfolio(all documents)           plain TypeScript, tested
                               │
                               ▼
   Property · Unit · Tenant · Lease · RentChange · OpenIssue   rebuilt in one transaction
```

Each PDF is hashed (SHA-256) and read by the AI **once**. After every upload or delete, the whole portfolio is
rebuilt from **all** documents, so the result does not depend on upload order. The current rent is never stored;
it is calculated for today from the initial rent and the rent changes.

---

## What the AI decides, what my code decides

**"AI extracts, code decides."**

**The AI** reads one document and reports what is written there (fixed JSON schema): document type, address,
unit, tenants, dates, net cold rent. If a document contradicts itself, the value stays empty and the AI lists both
values (Yilmaz: "§ 4 says 750 €, the attachment says 780 €"). It never chooses or calculates.

**My code** (`src/lib/reconcile.ts`, pure functions with tests) connects the documents: same property / unit /
tenant despite different spellings, duplicate copies, which lease a letter belongs to, end dates, rent increases,
the rent for a given day, contradictions between documents, and the wording of every open issue.

Why: the AI is great at reading messy German documents, but rules that link documents must be predictable and testable.

---

## Cost per document

Model `claude-opus-5-5` ($4 / $20 per million input / output tokens), measured on 13 real runs:

| | |
| --- | --- |
| Average | **≈ $0.03 per document** (≈ 5,300 input + 570 output tokens) |
| Range | $0.025 (short letter) – $0.042 (long lease) |
| All 10 sample documents | ≈ $0.35 |

Re-uploads and rebuilds cost nothing. The cost of each document is shown on the Documents page.

---

## Results

- **10 sample documents:** 2 properties, 5 units, 6 leases, exactly as expected. The scanned tax notice is read and
  attached to Hauptstraße 5. One open issue: the Yilmaz rent (750 € or 780 €?).
- **5 unseen documents** (`test-documents/`, generated with AI): a new property, a rent increase, a termination
  without a lease, a utility bill (unknown type) and a self-contradicting rent increase. All placed correctly or
  listed as issues; nothing guessed. The test found two weaknesses, both fixed and covered by tests.

---

## What I left out, and what comes next

**Extras done:** scans, a source document for every value, 35 tests.

What I would build next:
1. **Let the landlord decide:** choose the right value for a conflict (e.g. 750 € or 780 €) or correct a wrong one
   directly in the app. The decision is stored in a `Resolution` table that every rebuild applies. Today a conflict
   goes away only when the documents change (delete the wrong PDF, upload a corrected one).
2. **Automation:** a daily job that notifies the landlord by email or WhatsApp when a lease ends soon or a rent
   increase is coming, so no unit stays empty unnoticed.
3. **UI improvements:** a better mobile view, search and sorting in the portfolio, and an "ending soon" overview
   on the start page.

Next for **many landlords**: accounts (`landlordId` on every table), a job queue for uploads and AI retries,
rebuilding only the affected property, PDFs in object storage.

---

## Time spent

About **7 hours**, mostly because I learned Prisma and the Next.js App Router along the way, one of the best parts of
the project.

---

## Project structure

```
src/lib/extraction.ts    AI call, schema, prompt, cost
src/lib/reconcile.ts     all portfolio rules, no AI, no database (+ tests)
src/lib/rent.ts          current rent for a date (+ tests)
src/lib/rebuild.ts       writes the portfolio in one transaction
src/lib/queries.ts       read side for the pages
src/app/                 pages + API routes (upload, rebuild, documents)
src/components/          UI components
test-documents/          5 extra unseen test PDFs
```

AI tools were used while building this; I can explain every part of the solution. 🙂
