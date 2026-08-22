# ProductIntel

**Evidence-backed product enrichment for industrial commerce.**

ProductIntel transforms sparse manufacturer/product records (part number + short
description) into structured, commerce-ready product records — where
**every enriched attribute traces to Document → Page → Evidence**,
unsupported information stays **Unknown**, and conflicting sources are
surfaced rather than silently resolved.

> **No evidence → Unknown.** Values are never inferred from other products,
> other documents, or model priors.

Built for the UniHack 2026 challenge: it ingests the official 1,000-row sample
dataset (or **any** CSV with a recognizable part-number/SKU column — headers
are mapped semantically at import), enriches each product through a real
retrieval/extraction pipeline, and exports a CSV matching the official
252-column delivery format **exactly**.

## Core principles

- **Never hallucinate.** A value exists only because matching text was found in
  a source. No evidence → empty value, status `Unknown`.
- **Provenance everywhere.** Every attribute carries source document, page,
  evidence snippet, relevance score, confidence, and validation status.
- **Conflicts are visible.** Disagreeing sources produce status `Conflicting`
  with *both* evidences preserved for human review.
- **The output contract is sacred.** The 252 headers in
  `data/unihack-expected-output.csv` are read at runtime; nothing is renamed,
  dropped, or invented.
- **Row preservation is canonical.** The input dataset is the source of truth:
  every input row — duplicates, original order, verbatim identifiers with
  leading zeros intact — appears in the export, even when only part of the
  catalog has been enriched. Unenriched rows carry their original identifiers
  and honest blanks, never placeholder values.

## Architecture

```
Input CSV (any layout) ──► Dataset loader
        │                     │ semantic header mapping → canonical rows
        │                     │ every CSV data row kept (duplicates, order)
PDF upload ──► Ingestion     │
             (page-aware     │
              extraction)    ▼
                           BM25 retrieval (scoped per product/document)
                           │
                           ▼
         Structured extraction (labeled-line parser + spec miners)
                           │
                           ▼
        Normalization → conflict detection → confidence scoring
                           │
                           ▼
                  Product IQ (completeness · confidence ·
                        coverage · validation) + human decisions
                           │
                           ▼
   Canonical export: one row per input row ──► 252-column CSV
                           │
                           ▼
        Export validation gate (pass / warning / error)
```

Key modules:

| Module | Purpose |
|---|---|
| `src/lib/ingest/pdf.ts` | PDF → per-page text (`unpdf`) → page-aware chunks |
| `src/lib/retrieval/bm25.ts` | Deterministic local BM25 over chunks |
| `src/lib/schema-map.ts` | Semantic header mapping for arbitrary input CSVs |
| `src/lib/enrich/patterns.ts` | Generic `Label: value unit` parser + spec pattern miners |
| `src/lib/enrich/normalize.ts` | Unit canonicalization, fraction parsing, conflict comparison |
| `src/lib/enrich/pipeline.ts` | Orchestrates identify→classify→retrieve→extract→normalize→validate→score |
| `src/lib/enrich/iq.ts` | Explainable Product IQ from real enrichment state |
| `src/lib/enrich/validation.ts` | Human-in-the-loop issue generation (respects recorded decisions) |
| `src/lib/enrich/decisions.ts` | Per-attribute review decisions (accept / edit / unknown) |
| `src/lib/enrich/runs.ts` | Checkpointed batch runs; cross-run merge keyed `SKU#rowIndex` |
| `src/lib/unihack/schema.ts` | Loads/validates the 252-column contract at runtime |
| `src/lib/unihack/map-row.ts` | EnrichedProduct → exact contract row (+ pending-row builder) |
| `src/lib/unihack/export.ts` | Canonical assembly: one output row per dataset row |
| `src/lib/unihack/validate-export.ts` | Pre-download gate: pass / warning / error report |

Runtime state lives in `.data/` (gitignored): parsed dataset, uploaded PDFs +
chunks, enrichment runs, exports.

## Setup

```bash
npm install
cp .env.example .env.local   # optional — pipeline runs without any keys
npm run dev                  # http://localhost:3000
```

Requirements: Node 18.18+ (Node 20 recommended). No database, no external API
keys — storage is file-based under `.data/`. Accounts are optional (file-backed
sessions) — the dashboard greets signed-in operators by name and works without
an account too.

### Production

```bash
npm run build                # next build
npm run start                # serves the production build on :3000
```

Verification from a clean state:

```bash
npx tsc --noEmit                   # types
npm run lint                       # eslint
npm run build                      # production bundle
node scripts/smoke-test.mjs 8      # end-to-end: load → enrich → export → validate
node scripts/validate-export.mjs   # validate latest export against the contract
node scripts/verify-contract.mjs   # strict row-for-row contract assertions
```

All three scripts accept `APP_URL` to target a non-default host.

## Datasets and enrichment

1. Open **Product Intelligence** (`/app/intelligence`)
2. Click **Load sample dataset**, or import your own CSV — headers are mapped
   semantically (MPN / SKU / description / brand…); unmapped columns are kept
   verbatim as passthrough so no input data is lost
3. Set a batch size (e.g. 10 for a demo, 1000 for the full set) and click
   **Run batch** — progress is checkpointed after every product
4. Click **Validate output** on the export gate, then **Download CSV**

The pipeline is **row-for-row**: if the input contains duplicate part numbers
(the sample dataset does — `AVM6EV` appears twice), each input row still
produces its own output row, in original input order. Identifiers are never
normalized, trimmed, or regenerated — `00123` exports as `00123`.

**Partial enrichment never loses rows.** The export is assembled canonically
from the dataset: one output row per input row, always. Rows not yet enriched
carry their original identifiers and empty spec fields — they are *pending*,
not missing. Enrichment fills records in place across runs (newest result per
`SKU#rowIndex` wins), so targeted re-runs and batches accumulate instead of
replacing the catalog.

### Export validation gate

Download is gated by an explicit report that distinguishes three states:

| State | Meaning | Download |
|---|---|---|
| **Pass** | Contract satisfied; all rows enriched | Unlocked |
| **Warning** | Row preservation intact but enrichment incomplete (e.g. 10 of 1,000) | Unlocked |
| **Error** | Genuine contract violation | Blocked |

The gate verifies, against the live input dataset:

- **Row-for-row alignment** — input row count = output row count, same order
- **Identifiers preserved verbatim** — every part number matches its input row
  positionally, exact string including leading zeros
- **Duplicates preserved** — identifier multiset equality (same SKU appearing
  N times in the input appears N times in the output)
- **No invented values** — blanks stay blanks; placeholder text fails the check
- **Contract headers** — exactly the 252 expected columns
- **Enrichment complete** *(warning-level)* — how many rows are still pending

Only structural violations block export; partial coverage shows a clear
warning plus a **Run full batch** action that enriches just the pending rows,
without resetting or replacing already-enriched records.

**Batch runs are resumable.** Each completed product is checkpointed to
`.data/runs/<runId>.json`. If the server stops mid-run, restart it and resume:

```bash
curl -X POST localhost:3000/api/enrich/batch \
  -H 'Content-Type: application/json' \
  -d '{"resume":"<runId>"}'
```

Completed products are skipped; only pending ones are processed. A single
failing product is captured as a per-product error and never aborts the batch.

Or from the CLI:

```bash
node scripts/smoke-test.mjs 8     # end-to-end against $APP_URL (default :3000)
node scripts/verify-contract.mjs  # strict assertions on a fresh export
```

## Uploading a document

On **Knowledge Base** (`/app/knowledge-base`) or the Intelligence page:

1. Choose a document type (Datasheet / Catalog / Manual / SDS)
2. Optionally associate SKUs (comma-separated part numbers)
3. Upload a PDF — text is extracted **per page**, chunked (never flattened),
   indexed, and immediately usable as enrichment evidence

Documents associated with a SKU scope that product's retrieval; attributes
extracted from documents become `Verified`, values derived only from the input
record stay `Needs Review`.

## Human-in-the-loop review

Every attribute is reviewable, and decisions are first-class data:

- **Evidence Inspector** (Intelligence page) — per-attribute actions:
  **Accept** (mark verified), **Edit** (record a corrected value with the
  original preserved as provenance), **Unknown**, or **Flag for
  investigation** — each with the supporting evidence snippet attached.
- **Validation queue** (`/app/validation`) — conflicts, low-confidence values,
  unverified attributes, and coverage gaps are queued with counts and filters;
  resolving an issue records a real decision on the underlying attribute, so
  it stops regenerating. Reopening restores the original state.

Decisions feed back into Product IQ (validation factor) and into the export —
an accepted or edited value exports exactly as decided.

## Example workflow

```
1. Load dataset            → 1,000 products available (or import any CSV)
2. Upload SKF_6205_datasheet.pdf associated to "6205-2RS1"
3. Enrich "6205-2RS1"      → Bore 25 mm (Verified, page 42, 98%)
                             Weight — Unknown (no evidence found)
4. Run batch of 100        → checkpointed progress, per-product errors captured
5. Validation queue        → conflict shows Source A vs Source B → accept one,
                             edit to the true value, or mark Unknown
6. Export CSV              → all 1,000 rows present; 990 pending rows keep
                             their identifiers with honest blanks
7. Validate                → ⚠ warning "100 of 1,000 enriched" + Run full batch
                             → after completion: ✓ pass, download unlocked
```

## Environment variables

See `.env.example`. **None are required.** `APP_URL` (optional,
development-only) points the verification scripts at a running server. The
application itself reads no other environment variables.

## Deployment

ProductIntel is a **self-contained Node application** (`next build` +
`next start`). All runtime state — uploaded PDFs, chunks, run checkpoints,
exports — is persisted to the local `.data/` directory with atomic writes.

**Deployment requirement: a durable local filesystem.**

| Works | Does not work |
|---|---|
| VPS / bare metal (`npm run build && npm run start`) | Vercel / serverless functions (ephemeral FS) |
| Docker with a mounted volume for `/app/.data` | Containers writing to the image layer only |
| Render / Railway / Fly.io with a persistent disk | Multi-instance horizontal scaling without shared storage |

On an ephemeral filesystem the app still runs correctly, but uploaded
documents and enrichment runs will be lost on restart — that limitation is a
property of the storage layer, not hidden by the app. No object-storage
adapter is implemented; adding one would mean swapping the thin `src/lib/store.ts`
boundary for a keyed blob store.

## Known limitations

- Retrieval and extraction are deterministic (BM25 + pattern miners) — they do
  not paraphrase or infer; unusual spec phrasings may stay `Unknown`.
- Single-node persistence only (see Deployment).
- Accounts are single-node file-backed sessions; there is no SSO or password
  reset flow.
- Duplicate uploads of the same PDF create separate document records;
  enrichment remains deterministic because identical evidence yields identical
  values.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 + shadcn/radix
UI · `unpdf` for PDF text extraction · zero external services.

## UI

The interface is a permanent industrial-dark console (navy surfaces, semantic
accent language: blue = action/intelligence, teal = verified, amber = needs
review, red = conflict): dashboard with real catalog-health metrics and an
explainable Product IQ snapshot, evidence-first Product Intelligence workflow
with an 11-stage pipeline visual, knowledge base, validation queue, catalog
with filters/sort/pagination, and comparison. Fully responsive — mobile gets a
bottom navigation bar and full-screen inspectors. Brand identity (logo system,
favicon, guidelines) lives at `/brand`.

## Author

Built by **Shravani Dakve** for UniHack 2026.
