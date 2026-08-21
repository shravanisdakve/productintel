import { NextResponse } from 'next/server'
import { listDocuments } from '@/lib/documents'
import { latestCompletedRunProducts } from '@/lib/enrich/runs'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Enriched products from the latest completed run. */
export async function GET() {
  const products = await latestCompletedRunProducts()
  const documents = await listDocuments()
  return NextResponse.json({
    count: products.length,
    documents: documents.map(d => ({ id: d.id, name: d.name, kind: d.kind, status: d.status })),
    products,
  })
}
