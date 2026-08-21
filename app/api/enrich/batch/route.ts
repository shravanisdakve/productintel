import { NextResponse } from 'next/server'
import { createRun, listRuns, resumeRun, startRun } from '@/lib/enrich/runs'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

/** Start a batch enrichment run (bounded concurrency, checkpointed). */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))

    // Resume an interrupted run: completed products are skipped.
    if (typeof body?.resume === 'string' && body.resume) {
      const run = await resumeRun(body.resume)
      if (!run) return NextResponse.json({ error: 'Run not found' }, { status: 404 })
      return NextResponse.json({ runId: run.id, total: run.total, resumed: true })
    }

    const limit = Number.isFinite(body?.limit) ? Math.max(1, Math.floor(body.limit)) : undefined
    const skus = Array.isArray(body?.skus) ? body.skus.map(String) : undefined

    const run = await createRun({ limit, skus })
    void startRun(run.id)
    return NextResponse.json({ runId: run.id, total: run.total })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to start batch' },
      { status: 400 },
    )
  }
}

export async function GET() {
  const runs = await listRuns()
  return NextResponse.json({
    runs: runs.map(({ results, ...meta }) => ({ ...meta, resultCount: Object.keys(results).length })),
  })
}
