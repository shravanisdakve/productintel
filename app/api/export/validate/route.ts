import { NextResponse } from 'next/server'
import { listDocuments } from '@/lib/documents'
import { latestCompletedRunProducts } from '@/lib/enrich/runs'
import { validateExport } from '@/lib/unihack/validate-export'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Export validation gate — run before download. Verifies the export is
 * row-for-row aligned with the input dataset, identifiers are verbatim,
 * duplicates are preserved, and nothing was invented.
 */
export async function GET() {
  const products = await latestCompletedRunProducts()
  if (products.length === 0) {
    return NextResponse.json(
      { error: 'No completed enrichment run to validate — run a batch first' },
      { status: 409 },
    )
  }
  const documents = await listDocuments()
  const report = await validateExport(products, documents)
  return NextResponse.json(report)
}
