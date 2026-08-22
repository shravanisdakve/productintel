import { NextResponse } from 'next/server'
import { listDocuments, processDocument, savePdfUpload } from '@/lib/documents'
import type { DocumentKind } from '@/types/rag'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const KINDS: DocumentKind[] = ['Datasheet', 'Catalog', 'Manual', 'SDS', 'Other']

export async function GET() {
  const documents = await listDocuments()
  return NextResponse.json({ documents })
}

/** Real ingestion (PDF or CSV): store → extract text per page → chunk → index. */
export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const file = form.get('file')
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }
    if (!/\.(pdf|csv)$/i.test(file.name)) {
      return NextResponse.json({ error: 'Only PDF or CSV documents are supported' }, { status: 415 })
    }
    if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ error: 'File exceeds the 50 MB limit' }, { status: 400 })
    }

    const kindRaw = String(form.get('kind') ?? 'Datasheet') as DocumentKind
    const kind = KINDS.includes(kindRaw) ? kindRaw : 'Other'
    const skus = String(form.get('skus') ?? '')
      .split(/[;,\n]/)
      .map(s => s.trim())
      .filter(Boolean)

    const buffer = Buffer.from(await file.arrayBuffer())
    const { document } = await savePdfUpload({
      fileName: file.name,
      buffer,
      kind,
      associatedSkus: skus,
    })

    // Extract + chunk synchronously so the UI can show real page/chunk counts.
    const processed = await processDocument(document.id)
    return NextResponse.json({ document: processed ?? document }, { status: processed?.status === 'Failed' ? 422 : 200 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 },
    )
  }
}
