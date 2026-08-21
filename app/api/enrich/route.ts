import { NextResponse } from 'next/server'
import { getDataset } from '@/lib/dataset'
import { enrichProduct } from '@/lib/enrich/pipeline'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

/** Enrich a single product by SKU (must exist in the loaded dataset). */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const sku = String(body?.sku ?? '').trim()
    if (!sku) return NextResponse.json({ error: 'sku is required' }, { status: 400 })

    const dataset = await getDataset()
    if (!dataset) {
      return NextResponse.json({ error: 'No dataset loaded — load the input CSV first' }, { status: 409 })
    }

    const row = dataset.rows.find(r => r.Mfg_Part_Num.toUpperCase() === sku.toUpperCase())
    if (!row) return NextResponse.json({ error: `SKU "${sku}" not found in the loaded dataset` }, { status: 404 })

    const result = await enrichProduct(row)
    return NextResponse.json(result)
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Enrichment failed' },
      { status: 500 },
    )
  }
}
