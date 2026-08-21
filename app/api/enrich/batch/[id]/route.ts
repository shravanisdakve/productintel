import { NextResponse } from 'next/server'
import { getRun } from '@/lib/enrich/runs'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Params = { params: Promise<{ id: string }> }

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params
  const run = await getRun(id)
  if (!run) return NextResponse.json({ error: 'Run not found' }, { status: 404 })

  // lightweight progress payload; full results come via /api/products
  const { results, ...meta } = run
  return NextResponse.json({
    ...meta,
    sampleResults: Object.values(results).slice(0, 3),
  })
}
