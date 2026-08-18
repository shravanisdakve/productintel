'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, Check, FileSearch, Pencil, Search, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const initial = [
  {
    type: 'Attribute conflict',
    product: 'SKF 6205-2RS1 Deep Groove Bearing',
    attribute: 'Weight',
    a: '2.4 kg',
    b: '2.9 kg',
    recommendation: '2.4 kg',
    reason: 'Manufacturer technical source has higher authority.',
    confidence: '91%',
    tone: 'rose',
  },
  {
    type: 'Missing attribute',
    product: 'Siemens 1LE1001 IE3 Motor',
    attribute: 'Operating temperature',
    a: 'Not found',
    b: '—',
    recommendation: 'Unknown',
    reason: 'No authoritative value found in indexed documents.',
    confidence: '99%',
    tone: 'amber',
  },
  {
    type: 'Category mismatch',
    product: 'SICK IME18-08BPSZT0S Sensor',
    attribute: 'Suggested category',
    a: 'Proximity sensors',
    b: 'Photoelectric sensors',
    recommendation: 'Proximity sensors',
    reason: 'Model family and datasheet taxonomy match.',
    confidence: '86%',
    tone: 'blue',
  },
]

export default function ValidationPage() {
  const [issues, setIssues] = useState(initial)
  const resolve = (i: number) => setIssues(items => items.filter((_, index) => index !== i))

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
              <p className="mt-1 text-sm text-muted-foreground">Review conflicts, missing values, and low-confidence intelligence before publishing.</p>
            </div>
            <span className="inline-flex w-fit items-center gap-2 rounded border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700">
              <AlertTriangle className="size-3.5" /> {issues.length + 84} open issues
            </span>
          </div>
        </header>

        <div className="grid gap-3 sm:grid-cols-3">
          <QueueStat icon={ShieldAlert} label="Conflicts" value="34" />
          <QueueStat icon={Search} label="Low confidence" value="28" />
          <QueueStat icon={FileSearch} label="Missing attributes" value="25" />
        </div>

        <div className="space-y-4">
          {issues.map((issue, i) => (
            <Card key={issue.product + issue.attribute} className="rounded-md border-border/80 shadow-none">
              <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/70 px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
                        issue.tone === 'rose'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : issue.tone === 'amber'
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : 'border-blue-200 bg-blue-50 text-blue-700'
                      }`}
                    >
                      {issue.type}
                    </span>
                    <span className="text-xs text-muted-foreground">{issue.product}</span>
                  </div>
                  <CardTitle className="mt-3 text-base">{issue.attribute}</CardTitle>
                </div>
                <span className="text-right">
                  <span className="block font-mono text-lg font-semibold text-primary">{issue.confidence}</span>
                  <span className="text-[10px] text-muted-foreground">AI confidence</span>
                </span>
              </CardHeader>
              <CardContent className="space-y-4 px-5 py-5">
                <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr]">
                  <Source label="Source A" value={issue.a} />
                  <Source label="Source B" value={issue.b} />
                  <Source label="AI recommendation" value={issue.recommendation} highlight />
                </div>
                <div className="rounded border border-border bg-muted/30 px-4 py-3 text-xs">
                  <span className="font-semibold">Reasoning: </span>
                  <span className="text-muted-foreground">{issue.reason}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => resolve(i)}>
                    <Check className="size-3.5" /> Approve
                  </Button>
                  <Button size="sm" variant="outline">
                    <Pencil className="size-3.5" /> Edit
                  </Button>
                  <Button size="sm" variant="ghost">
                    <FileSearch className="size-3.5" /> Investigate
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {issues.length === 0 && (
            <Card className="rounded-md border-dashed shadow-none">
              <CardContent className="flex flex-col items-center py-16 text-center">
                <Check className="size-8 text-emerald-600" />
                <p className="mt-3 text-sm font-semibold">Queue cleared for this demo</p>
                <p className="mt-1 text-xs text-muted-foreground">Approved issues move into the product validation trail.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function Source({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-md border px-4 py-3 ${highlight ? 'border-primary/30 bg-primary/[0.04]' : 'border-border bg-background'}`}>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-2 font-semibold ${highlight ? 'text-primary' : ''}`}>{value}</p>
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
