import { NextResponse } from 'next/server'
import { listDocuments } from '@/lib/documents'
import { latestCompletedRunProducts } from '@/lib/enrich/runs'
import { exportProductsToCsv } from '@/lib/unihack/export'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Export enriched products to the exact UniHack 252-column CSV.
 * Always emits every contract header; unsupported values stay blank.
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const download = url.searchParams.get('download') === '1'

  const products = await latestCompletedRunProducts()
  if (products.length === 0) {
    return NextResponse.json(
      { error: 'No completed enrichment run to export — run a batch first' },
      { status: 409 },
    )
  }

  const documents = await listDocuments()
  const { csv, headers, rowCount } = await exportProductsToCsv(products, documents)

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'X-Header-Count': String(headers.length),
      'X-Row-Count': String(rowCount),
      ...(download
        ? { 'Content-Disposition': `attachment; filename="productintel-unihack-output-${rowCount}.csv"` }
        : {}),
    },
  })
}
