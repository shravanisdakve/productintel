import 'server-only'
import { randomUUID } from 'crypto'
import type { EnrichedProduct, EnrichmentRun } from '@/types/rag'
import { paths, readJson, writeJson } from '@/lib/store'
import { getDataset } from '@/lib/dataset'
import { enrichProduct } from '@/lib/enrich/pipeline'
import { applyAttributeDecisions } from '@/lib/enrich/decisions'

/**
 * Batch enrichment run manager.
 *
 * Designed for the 1,000-row evaluation dataset:
 *  - bounded concurrency (never 1,000 parallel enrichments)
 *  - checkpointed after EVERY product (resumable, crash-safe)
 *  - per-product error capture (one bad row never kills the batch)
 */

const CONCURRENCY = 8

const activeRuns = new Set<string>()

// Serialized read-modify-write per run file — prevents lost updates when
// concurrent workers checkpoint their results.
const runLocks = new Map<string, Promise<unknown>>()

async function withRunLock<T>(runId: string, fn: () => Promise<T>): Promise<T> {
  const prev = runLocks.get(runId) ?? Promise.resolve()
  const next = prev.then(fn, fn)
  runLocks.set(runId, next.catch(() => undefined))
  return next
}

export async function createRun(opts: { limit?: number; skus?: string[] }): Promise<EnrichmentRun> {
  const dataset = await getDataset()
  if (!dataset) throw new Error('No dataset loaded — load the input CSV first')

  // Stable per-row keys (SKU + original dataset index) preserve duplicate rows.
  let indexed = dataset.rows.map((row, i) => ({
    key: `${row.Mfg_Part_Num.toUpperCase()}#${i}`,
    sku: row.Mfg_Part_Num,
    row,
  }))
  if (opts.skus && opts.skus.length > 0) {
    const wanted = new Set(opts.skus.map(s => s.toUpperCase()))
    indexed = indexed.filter(e => wanted.has(e.sku.toUpperCase()))
  }
  if (opts.limit !== undefined) indexed = indexed.slice(0, opts.limit)
  if (indexed.length === 0) throw new Error('No matching products for this batch')

  const run: EnrichmentRun = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: 'running',
    total: indexed.length,
    processed: 0,
    succeeded: 0,
    failed: 0,
    entries: indexed.map(({ key, sku }) => ({ key, sku })),
    errors: [],
    results: {},
  }
  await writeJson(runFile(run.id), run)
  return run
}

/** Fire-and-forget processing loop with checkpointing. */
export async function startRun(runId: string): Promise<void> {
  if (activeRuns.has(runId)) return
  activeRuns.add(runId)
  void processLoop(runId).finally(() => activeRuns.delete(runId))
}

/**
 * Resume a checkpointed run (e.g. after a server restart mid-batch).
 * Completed products are skipped — only pending entries are processed.
 */
export async function resumeRun(runId: string): Promise<EnrichmentRun | null> {
  const run = await getRun(runId)
  if (!run) return null
  if (run.status === 'running') startRun(runId)
  return run
}

async function processLoop(runId: string): Promise<void> {
  try {
    const dataset = await getDataset()
    const run = await getRun(runId)
    if (!dataset || !run) return

    // Same key derivation as createRun — stable across restarts.
    const byKey = new Map<string, (typeof dataset.rows)[number]>(
      dataset.rows.map((r, i) => [`${r.Mfg_Part_Num.toUpperCase()}#${i}`, r]),
    )
    const pending = run.entries.filter(e => !run.results[e.key])

    let cursor = 0
    async function worker(): Promise<void> {
      while (cursor < pending.length) {
        const entry = pending[cursor++]
        const row = byKey.get(entry.key)
        if (!row) continue
        try {
          const { product } = await enrichProduct(row)
          await withRunLock(runId, async () => {
            const current = await getRun(runId)
            if (!current || current.status !== 'running') return
            current.results[entry.key] = { ...product, runId }
            current.processed += 1
            current.succeeded += 1
            current.updatedAt = new Date().toISOString()
            await writeJson(runFile(runId), current)
          })
        } catch (err) {
          await withRunLock(runId, async () => {
            const current = await getRun(runId)
            if (!current || current.status !== 'running') return
            current.processed += 1
            current.failed += 1
            current.errors.push({ sku: entry.sku, message: err instanceof Error ? err.message : 'Unknown error' })
            current.updatedAt = new Date().toISOString()
            await writeJson(runFile(runId), current)
          })
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, worker))

    await withRunLock(runId, async () => {
      const final = await getRun(runId)
      if (final && final.status === 'running') {
        final.status = final.failed > 0 && final.succeeded === 0 ? 'failed' : 'completed'
        final.updatedAt = new Date().toISOString()
        await writeJson(runFile(runId), final)
      }
    })
  } catch {
    const run = await getRun(runId)
    if (run && run.status === 'running') {
      run.status = 'failed'
      run.updatedAt = new Date().toISOString()
      await writeJson(runFile(runId), run)
    }
  }
}

function runFile(id: string): string {
  return `${paths.runsDir}/${id}.json`
}

export async function getRun(id: string): Promise<EnrichmentRun | null> {
  return readJson<EnrichmentRun>(runFile(id))
}

export async function listRuns(): Promise<EnrichmentRun[]> {
  const { promises: fs } = await import('fs')
  try {
    const files = await fs.readdir(paths.runsDir)
    const runs = await Promise.all(files.filter(f => f.endsWith('.json')).map(f => getRun(f.replace(/\.json$/, ''))))
    return runs.filter((r): r is EnrichmentRun => r !== null).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  } catch {
    return []
  }
}

/**
 * Archive every run on dataset swap: entry keys embed per-dataset row
 * indices, so results from a previous dataset would corrupt the new
 * catalog's row-for-row alignment. Archived runs stay on disk for audit.
 */
export async function archiveAllRuns(): Promise<number> {
  const runs = await listRuns()
  let archived = 0
  for (const run of runs) {
    if (run.status === 'running' || run.status === 'archived') continue
    await writeJson(runFile(run.id), { ...run, status: 'archived', updatedAt: new Date().toISOString() })
    archived++
  }
  return archived
}

/**
 * The current enrichment catalog: newest result PER dataset row across ALL
 * completed runs, emitted in original dataset row order.
 *
 * Why not "latest run only": targeted re-enrichment runs (e.g. after a
 * datasheet upload) contain a handful of SKUs — using just the latest run
 * would REPLACE the exported catalog with those few rows. Merging per
 * entry key keeps the full row-for-row dataset alignment while picking up
 * re-enriched products.
 */
export async function latestCompletedRunProducts(): Promise<EnrichedProduct[]> {
  const runs = (await listRuns()).filter(r => r.status === 'completed')
  if (runs.length === 0) return []

  const best = new Map<string, EnrichedProduct>()
  for (const run of runs) {
    // listRuns() is newest-first; first writer wins = freshest result.
    for (const e of run.entries ?? []) {
      const p = run.results[e.key]
      if (p && !best.has(e.key)) best.set(e.key, p)
    }
  }

  const withIndex = (p: EnrichedProduct, key: string): { idx: number; p: EnrichedProduct } => ({
    idx: Number(/#(\d+)$/.exec(key)?.[1] ?? Number.MAX_SAFE_INTEGER),
    p,
  })
  const merged = [...best.entries()]
    .map(([key, p]) => withIndex(p, key))
    .sort((a, b) => a.idx - b.idx)
    .map(x => x.p)
  return applyAttributeDecisions(merged)
}
