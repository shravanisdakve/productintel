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
dataset, enriches each product through a real retrieval/extraction pipeline,
and exports a CSV matching the official 252-column delivery format **exactly**.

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

## Architecture

```
Input CSV (6 cols) ──► Dataset loader
                          │
PDF upload ──► Ingestion (page-aware text extraction → chunks)
                          │
                          ▼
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
                        coverage · validation)
                          │
                          ▼
        UniHack 252-column mapper ──► CSV export + validator
```

Key modules:

| Module | Purpose |
|---|---|
| `src/lib/ingest/pdf.ts` | PDF → per-page text (`unpdf`) → page-aware chunks |
| `src/lib/retrieval/bm25.ts` | Deterministic local BM25 over chunks |
| `src/lib/enrich/patterns.ts` | Generic `Label: value unit` parser + spec pattern miners |
| `src/lib/enrich/normalize.ts` | Unit canonicalization, fraction parsing, conflict comparison |
| `src/lib/enrich/pipeline.ts` | Orchestrates identify→classify→retrieve→extract→normalize→validate→score |
| `src/lib/enrich/iq.ts` | Product IQ from real enrichment state |
| `src/lib/enrich/validation.ts` | Human-in-the-loop issue generation |
| `src/lib/enrich/runs.ts` | Checkpointed batch runs (concurrency-bounded, resumable) |
| `src/lib/unihack/schema.ts` | Loads/validates the 252-column contract at runtime |
| `src/lib/unihack/map-row.ts` | EnrichedProduct → exact contract row |

Runtime state lives in `.data/` (gitignored): parsed dataset, uploaded PDFs +
chunks, enrichment runs, exports.

## Setup

```bash
npm install
cp .env.example .env.local   # optional — pipeline runs without any keys
npm run dev                  # http://localhost:3000
```

Requirements: Node 18.18+ (Node 20 recommended). No database, no external API
keys — storage is file-based under `.data/`.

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

## Processing the sample CSV

1. Open **Product Intelligence** (`/app/intelligence`)
2. Click **Load sample dataset** (parses `data/unihack-sample-input.csv`)
3. Set a batch size (e.g. 10 for a demo, 1000 for the full set) and click
   **Run batch** — progress is checkpointed after every product
4. Click **Export CSV** when the run completes

The pipeline is **row-for-row**: if the input contains duplicate part numbers
(the sample dataset does — `AVM6EV` appears twice), each input row still
produces its own output row, in original input order.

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

## Example workflow

```
1. Load dataset            → 1,000 products available
2. Upload SKF_6205_datasheet.pdf associated to "6205-2RS1"
3. Enrich "6205-2RS1"      → Bore 25 mm (Verified, page 42, 98%)
                             Weight — Unknown (no evidence found)
4. Run batch of 100        → checkpointed progress, per-product errors captured
5. Validation queue        → conflicts show Source A vs Source B vs recommendation
6. Export CSV              → exactly 252 columns, dynamic ATTRIBUTE triplets
7. Validate                → ✓ header-perfect against the contract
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
- Demo statistics on the dashboard are static placeholders, clearly labeled,
  shown only until a real run exists.
- Duplicate uploads of the same PDF create separate document records;
  enrichment remains deterministic because identical evidence yields identical
  values.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 + shadcn/radix
UI · `unpdf` for PDF text extraction · zero external services.

## UI

The interface is an intentionally designed industrial data-quality console:
dashboard with catalog health, evidence-first Product Intelligence workflow,
knowledge base, validation queue, catalog, and comparison. Demo statistics are
shown (clearly labeled) until real data has been processed.

## Author

Built by **Shravani Dakve** for UniHack 2026.
