import { NextResponse } from 'next/server'
import { attrDecisionKey, recordDecision } from '@/lib/enrich/decisions'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const ACTIONS = ['accept', 'edit', 'unknown', 'flag', 'reset'] as const

/**
 * Record a human decision on a product attribute (Evidence Inspector /
 * Validation Queue). Decisions persist across re-enrichment runs and are
 * applied whenever products are read.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const sku = String(body?.sku ?? '').trim()
  const attribute = String(body?.attribute ?? '').trim()
  const action = String(body?.action ?? '') as (typeof ACTIONS)[number]
  const value = body?.value === undefined ? undefined : String(body.value)

  if (!sku || !attribute) {
    return NextResponse.json({ error: 'sku and attribute are required' }, { status: 400 })
  }
  if (!ACTIONS.includes(action)) {
    return NextResponse.json({ error: `action must be one of ${ACTIONS.join(', ')}` }, { status: 400 })
  }
  if (action === 'edit' && !(value ?? '').trim()) {
    return NextResponse.json({ error: 'a non-empty value is required for edit' }, { status: 400 })
  }

  await recordDecision(sku, attribute, action, value, body?.previousValue ?? undefined)
  return NextResponse.json({ ok: true, key: attrDecisionKey(sku, attribute) })
}
