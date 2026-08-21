import { NextResponse } from 'next/server'
import { paths, readJson, writeJson } from '@/lib/store'
import { latestCompletedRunProducts } from '@/lib/enrich/runs'
import { generateValidationIssues } from '@/lib/enrich/validation'
import type { ValidationIssue } from '@/types/rag'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Issue state overrides (approve/edit/investigate) persisted across reloads. */
type IssueStateMap = Record<string, Partial<Pick<ValidationIssue, 'status'>> & { resolvedValue?: string }>

async function readIssueStates(): Promise<IssueStateMap> {
  return (await readJson<IssueStateMap>(paths.issues)) ?? {}
}

export async function GET() {
  const products = await latestCompletedRunProducts()
  const states = await readIssueStates()
  const issues = generateValidationIssues(products).map(iss => ({
    ...iss,
    ...(states[iss.id] ?? {}),
    recommendation: states[iss.id]?.resolvedValue ?? iss.recommendation,
  }))
  return NextResponse.json({ issues, openCount: issues.filter(i => i.status === 'open').length })
}

/** Approve / edit / investigate an issue — operates on real enrichment state. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const id = String(body?.id ?? '')
  const action = String(body?.action ?? '')
  if (!id || !['approve', 'edit', 'investigate', 'reset'].includes(action)) {
    return NextResponse.json({ error: 'id and action are required' }, { status: 400 })
  }

  const states = await readIssueStates()
  if (action === 'reset') {
    delete states[id]
  } else if (action === 'approve') {
    states[id] = { status: 'approved' }
  } else if (action === 'investigate') {
    states[id] = { status: 'investigating' }
  } else if (action === 'edit') {
    const value = String(body?.value ?? '').trim()
    if (!value) return NextResponse.json({ error: 'value is required for edit' }, { status: 400 })
    states[id] = { status: 'edited', resolvedValue: value }
  }
  await writeJson(paths.issues, states)
  return NextResponse.json({ ok: true })
}
