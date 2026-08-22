'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, Check, CircleSlash, FileSearch, Flag, Loader2, Pencil, Search, ShieldAlert, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { ValidationIssue } from '@/types/rag'
import { api } from '@/lib/client/api'

const TONES: Record<string, string> = {
  'Attribute conflict': 'border-destructive/35 bg-destructive/10 text-destructive',
  'Reviewer flag': 'border-primary/35 bg-primary/10 text-primary',
  'Missing attribute': 'border-warning/35 bg-warning/10 text-warning',
  'Low confidence': 'border-warning/35 bg-warning/10 text-warning',
  'Unverified value': 'border-warning/35 bg-warning/10 text-warning',
  'Normalization issue': 'border-primary/35 bg-primary/10 text-primary',
  'Potential product mismatch': 'border-primary/35 bg-primary/10 text-primary',
}

type Filter = 'all' | 'conflicts' | 'lowconf' | 'unverified' | 'flags' | 'coverage' | 'resolved'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All open' },
  { id: 'conflicts', label: 'Conflicts' },
  { id: 'lowconf', label: 'Low confidence' },
  { id: 'unverified', label: 'Unverified' },
  { id: 'flags', label: 'Reviewer flags' },
  { id: 'coverage', label: 'Coverage gaps' },
  { id: 'resolved', label: 'Resolved' },
]

function matchesFilter(issue: ValidationIssue, filter: Filter): boolean {
  switch (filter) {
    case 'all': return issue.status === 'open'
    case 'conflicts': return issue.status === 'open' && issue.type === 'Attribute conflict'
    case 'lowconf': return issue.status === 'open' && issue.type === 'Low confidence'
    case 'unverified': return issue.status === 'open' && issue.type === 'Unverified value'
    case 'flags': return issue.status === 'open' && issue.type === 'Reviewer flag'
    case 'coverage': return issue.status === 'open' && (issue.type === 'Potential product mismatch' || issue.type === 'Missing attribute')
    case 'resolved': return issue.status !== 'open'
  }
}

export default function ValidationPage() {
  const [issues, setIssues] = useState<ValidationIssue[] | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const refresh = useCallback(() => {
    api.issues().then(r => setIssues(r.issues)).catch(() => setIssues([]))
  }, [])

  useEffect(refresh, [refresh])

  const act = async (issue: ValidationIssue, action: 'approve' | 'edit' | 'unknown' | 'investigate' | 'reset', value?: string) => {
    setBusyId(issue.id)
    try {
      await api.issueAction(issue.id, action, value)
      toast.success(
        action === 'approve' ? `Accepted ${issue.attribute} — catalog and Product IQ updated`
        : action === 'edit' ? `${issue.attribute} corrected — catalog updated`
        : action === 'unknown' ? `${issue.attribute} marked Unknown`
        : action === 'reset' ? 'Decision cleared — original enrichment restored'
        : 'Marked as investigating',
      )
      refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Action failed')
    } finally {
      setBusyId(null)
      setEditingId(null)
    }
  }

  const open = issues?.filter(i => i.status === 'open') ?? []
  const shown = issues?.filter(i => matchesFilter(i, filter)) ?? []
  const countFor = (f: Filter) => issues?.filter(i => matchesFilter(i, f)).length ?? 0
  const conflicts = open.filter(i => i.type === 'Attribute conflict').length
  const lowConf = open.filter(i => i.type === 'Low confidence' || i.type === 'Unverified value').length
  const missingish = open.filter(i => i.type === 'Potential product mismatch' || i.type === 'Missing attribute').length

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-6 lg:px-8">
        <header className="border-b border-border pb-5">
          <Link href="/app" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Dashboard
          </Link>
          <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Human-in-the-loop quality control</p>
          <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Validation Queue</h1>
              <p className="mt-1 text-sm text-muted-foreground">Review conflicts, unverified values, and low-confidence intelligence before publishing.</p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded border border-warning/35 bg-warning/10 px-3 py-1.5 text-xs font-medium text-warning">
              <AlertTriangle className="size-3.5" /> {open.length} open issues
            </span>
          </div>
        </header>

        <div className="grid gap-3 sm:grid-cols-3">
          <QueueStat icon={ShieldAlert} label="Conflicts" value={String(conflicts)} />
          <QueueStat icon={Search} label="Low confidence / unverified" value={String(lowConf)} />
          <QueueStat icon={FileSearch} label="Coverage gaps" value={String(missingish)} />
        </div>

        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {FILTERS.map(f => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`shrink-0 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === f.id ? 'border-border-active bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.label} <span className={`font-mono ${filter === f.id ? 'text-primary-foreground/75' : 'opacity-60'}`}>{countFor(f.id)}</span>
            </button>
          ))}
        </div>

        {issues === null ? (
          <Card className="rounded-md border-border/80 shadow-none">
            <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading validation queue…
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {shown.map(issue => (
              <Card key={`${issue.id}-${issue.status}`} className="rounded-md border-border/80 shadow-none">
                <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/70 px-5 py-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-medium ${TONES[issue.type] ?? TONES['Low confidence']}`}>{issue.type}</span>
                      <span className="text-xs text-muted-foreground">{issue.product}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">{issue.sku}</span>
                      {issue.status !== 'open' && (
                        <span className="rounded border border-success/35 bg-success/10 px-2 py-0.5 text-[10px] font-medium capitalize text-success">{issue.status}</span>
                      )}
                    </div>
                    <CardTitle className="mt-3 text-base">{issue.attribute}</CardTitle>
                  </div>
                  <span className="text-right">
                    <span className="block font-mono text-lg font-semibold text-primary">{Math.round(issue.confidence * 100)}%</span>
                    <span className="text-[10px] text-muted-foreground">Confidence</span>
                  </span>
                </CardHeader>
                <CardContent className="space-y-4 px-5 py-5">
                  <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr]">
                    <Source label="Source A" value={issue.sourceAValue} />
                    <Source label="Source B" value={issue.sourceBValue} />
                    <Source label="Recommended value" value={issue.recommendation} highlight />
                  </div>
                  <div className="rounded border border-border bg-muted/30 px-4 py-3 text-xs">
                    <span className="font-semibold">Reasoning: </span>
                    <span className="text-muted-foreground">{issue.reasoning}</span>
                  </div>

                  {editingId === issue.id ? (
                    <div className="flex items-center gap-2">
                      <Input id="issue-corrected-value" name="correctedValue" value={editValue} onChange={e => setEditValue(e.target.value)} placeholder="Corrected value…" className="h-8 text-xs" autoFocus />
                      <Button size="sm" onClick={() => act(issue, 'edit', editValue)} disabled={!editValue.trim() || busyId === issue.id}>
                        <Check className="size-3.5" /> Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : issue.status === 'open' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => act(issue, 'approve')} disabled={busyId === issue.id}>
                        {busyId === issue.id ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Accept current value
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => { setEditingId(issue.id); setEditValue('') }}>
                        <Pencil className="size-3.5" /> Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => act(issue, 'unknown')} disabled={busyId === issue.id}>
                        <CircleSlash className="size-3.5" /> Mark Unknown
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => act(issue, 'investigate')} disabled={busyId === issue.id}>
                        <FileSearch className="size-3.5" /> Investigate
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => act(issue, 'reset')} disabled={busyId === issue.id}>
                        <Undo2 className="size-3.5" /> Reopen (clear decision)
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
            {shown.length === 0 && (
              <Card className="rounded-md border-dashed shadow-none">
                <CardContent className="flex flex-col items-center py-16 text-center">
                  {filter === 'resolved' ? (
                    <>
                      <Flag className="size-8 text-muted-foreground/40" />
                      <p className="mt-3 text-sm font-semibold">Nothing resolved yet</p>
                      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                        Accept, correct, or mark an attribute Unknown — resolved items appear here with a reopen option.
                      </p>
                    </>
                  ) : (
                    <>
                      <Check className="size-8 text-success" />
                      <p className="mt-3 text-sm font-semibold">{issues.length === 0 ? 'No validation issues' : 'Queue cleared for this filter'}</p>
                      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                        {issues.length === 0
                          ? 'Run a batch enrichment from the Product Intelligence page — any conflicts or unverified values will appear here.'
                          : 'Switch filters to see other categories, or upload manufacturer documents to prevent issues at the source.'}
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Source({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-md border px-4 py-3 ${highlight ? 'border-primary/30 bg-primary/[0.04]' : 'border-border bg-background'}`}>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-2 break-words font-semibold ${highlight ? 'text-primary' : ''}`}>{value}</p>
    </div>
  )
}

function QueueStat({ icon: Icon, label, value }: { icon: typeof AlertTriangle; label: string; value: string }) {
  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardContent className="flex items-center gap-3 px-4 py-4">
        <Icon className="size-4 text-primary" />
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-1 text-xl font-semibold">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}
