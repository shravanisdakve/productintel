import { NextResponse } from 'next/server'
import {
  getDataset,
  loadBundledDataset,
  loadDatasetFromCsvText,
  MAX_CSV_BYTES,
  validateDatasetCsv,
} from '@/lib/dataset'
import { archiveAllRuns } from '@/lib/enrich/runs'
import { paths, writeJson } from '@/lib/store'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const dataset = await getDataset()
  return NextResponse.json({
    loaded: !!dataset,
    sourceName: dataset?.sourceName ?? null,
    count: dataset?.count ?? 0,
    loadedAt: dataset?.loadedAt ?? null,
    // small preview for pickers/search UIs — never the full dataset
    preview: dataset?.rows.slice(0, 50).map(r => ({ sku: r.Mfg_Part_Num, desc: r.Part_Desc })) ?? [],
  })
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') ?? ''

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData()
      const file = form.get('file')
      if (!(file instanceof File)) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 })
      }
      if (file.size > MAX_CSV_BYTES) {
        return NextResponse.json({ error: 'CSV exceeds the 20 MB limit' }, { status: 400 })
      }

      const mode = form.get('mode') === 'validate' ? 'validate' : 'import'
      const buffer = Buffer.from(await file.arrayBuffer())

      if (mode === 'validate') {
        // Analyze only — nothing is persisted; the UI shows this report first.
        const report = await validateDatasetCsv(buffer, file.name)
        return NextResponse.json({ ok: true, mode, report })
      }

      const text = buffer.toString('utf8')
      const state = await loadDatasetFromCsvText(text, file.name)
      const archived = await archiveAllRuns()
      // Issue snapshots reference the previous dataset's products — reset.
      await writeJson(paths.issues, {})
      return NextResponse.json({ ok: true, count: state.count, sourceName: state.sourceName, archivedRuns: archived })
    }

    const body = await req.json().catch(() => ({}))
    if (body?.source === 'bundled') {
      const state = await loadBundledDataset()
      const archived = await archiveAllRuns()
      await writeJson(paths.issues, {})
      return NextResponse.json({ ok: true, count: state.count, sourceName: state.sourceName, archivedRuns: archived })
    }
    return NextResponse.json({ error: 'Provide source:"bundled" or a multipart file' }, { status: 400 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load dataset' },
      { status: 400 },
    )
  }
}
