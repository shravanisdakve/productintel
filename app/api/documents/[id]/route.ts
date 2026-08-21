import { NextResponse } from 'next/server'
import { deleteDocument, getChunks, getDocument } from '@/lib/documents'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Params = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params
  const document = await getDocument(id)
  if (!document) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const chunks = await getChunks(id)
  return NextResponse.json({
    document,
    chunkPreview: chunks.slice(0, 5).map(c => ({ page: c.page, chunkIndex: c.chunkIndex, text: c.text.slice(0, 200) })),
  })
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params
  const ok = await deleteDocument(id)
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 })
}
