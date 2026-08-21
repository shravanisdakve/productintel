import { NextResponse } from 'next/server'
import { getDataset } from '@/lib/dataset'
import { listDocuments } from '@/lib/documents'
import { listRuns } from '@/lib/enrich/runs'
import { ensureDataDirs } from '@/lib/store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Aggregate app state for the dashboard / demo-mode detection. */
export async function GET() {
  await ensureDataDirs()
  const [dataset, documents, runs] = await Promise.all([getDataset(), listDocuments(), listRuns()])
  const lastRun = runs[0] ?? null

  return NextResponse.json({
    demoMode: !lastRun || lastRun.succeeded === 0,
    dataset: dataset ? { loadedAt: dataset.loadedAt, sourceName: dataset.sourceName, count: dataset.count } : null,
    documents: {
      total: documents.length,
      indexed: documents.filter(d => d.status === 'Indexed').length,
      failed: documents.filter(d => d.status === 'Failed').length,
    },
    lastRun: lastRun
      ? {
          id: lastRun.id,
          status: lastRun.status,
          createdAt: lastRun.createdAt,
          updatedAt: lastRun.updatedAt,
          total: lastRun.total,
          processed: lastRun.processed,
          succeeded: lastRun.succeeded,
          failed: lastRun.failed,
        }
      : null,
  })
}
