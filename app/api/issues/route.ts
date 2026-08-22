import { NextResponse } from 'next/server'
import { paths, readJson, writeJson } from '@/lib/store'
import { latestCompletedRunProducts } from '@/lib/enrich/runs'
import { generateValidationIssues } from '@/lib/enrich/validation'
import { recordDecision } from '@/lib/enrich/decisions'
import type { ValidationIssue } from '@/types/rag'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Resolved/investigating issues keep a full snapshot: once a decision lands,
 * the issue stops regenerating, so this is what powers the Resolved tab and
 * follow-up actions (mark unknown, reopen).
 */
type IssueStateMap = Record<string, ValidationIssue>

async function readIssueStates(): Promise<IssueStateMap> {
  return (await readJson<IssueStateMap>(paths.issues)) ?? {}
}

export async function GET() {
  const products = await latestCompletedRunProducts()
  const [generated, states] = await Promise.all([
    Promise.resolve(generateValidationIssues(products)),
    readIssueStates(),
  ])
  const generatedIds = new Set(generated.map(i => i.id))
  const issues: ValidationIssue[] = [
    ...generated.map(i => (states[i.id] ? { ...i, status: states[i.id].status } : i)),
    // Remembered issues that no longer regenerate (resolved or investigating)
    ...Object.entries(states)
      .filter(([id, s]) => !generatedIds.has(id) && s.status !== 'open')
      .map(([, s]) => ({ ...s, recommendation: s.recommendation })),
  ]
  return NextResponse.json({ issues, openCount: issues.filter(i => i.status === 'open').length })
}

/**
 * Resolve an issue — approve/edit/mark-unknown write real attribute
 * decisions (same store as the evidence inspector), investigate keeps the
 * issue open with a status note, reset clears both override and decision.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const id = String(body?.id ?? '')
  const action = String(body?.action ?? '')
  if (!id || !['approve', 'edit', 'unknown', 'investigate', 'reset'].includes(action)) {
    return NextResponse.json({ error: 'id and a valid action are required' }, { status: 400 })
  }

  const products = await latestCompletedRunProducts()
  const [generated, states] = await Promise.all([
    Promise.resolve(generateValidationIssues(products)),
    readIssueStates(),
  ])
  const issue = generated.find(i => i.id === id) ?? states[id]
  if (!issue) {
    return NextResponse.json({ error: 'Issue not found — it may already be resolved or the catalog changed' }, { status: 404 })
  }

  if (action === 'edit') {
    const value = String(body?.value ?? '').trim()
    if (!value) return NextResponse.json({ error: 'value is required for edit' }, { status: 400 })
    await recordDecision(issue.sku, issue.attribute, 'edit', value)
    states[id] = { ...issue, status: 'edited', recommendation: value }
  } else if (action === 'approve') {
    await recordDecision(issue.sku, issue.attribute, 'accept')
    states[id] = { ...issue, status: 'approved' }
  } else if (action === 'unknown') {
    await recordDecision(issue.sku, issue.attribute, 'unknown')
    states[id] = { ...issue, status: 'unknown' }
  } else if (action === 'investigate') {
    states[id] = { ...issue, status: 'investigating' }
  } else {
    // reset/reopen: clear the override and any recorded human decision
    delete states[id]
    await recordDecision(issue.sku, issue.attribute, 'reset')
  }

  await writeJson(paths.issues, states)
  return NextResponse.json({ ok: true })
}
