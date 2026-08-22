'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  CircleGauge,
  CircleSlash,
  Clock,
  Database,
  FileWarning,
  ListChecks,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  XCircle,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { EnrichedProduct } from '@/types/rag'
import { api, type AppState } from '@/lib/client/api'

interface AttentionItem {
  sku: string
  product: string
  issue: string
  confidence: string
  iq: number
  status: string
  tone: 'warning' | 'danger' | 'info'
}

interface Metrics {
  totalProducts: string
  totalProductsNote: string
  enrichedProducts: string
  needsReview: string
  conflicts: string
  avgIq: string
  avgCompleteness: string
}

export default function DashboardHome() {
  const [state, setState] = useState<AppState | null>(null)
  const [products, setProducts] = useState<EnrichedProduct[]>([])
  const [issueStats, setIssueStats] = useState<{ total: number; open: number } | null>(null)
  const [userName, setUserName] = useState<string | null>(null)

  useEffect(() => {
    api.state().then(setState).catch(() => {})
    api.products().then(r => setProducts(r.products)).catch(() => {})
    api.issues().then(r => setIssueStats({ total: r.issues.length, open: r.openCount })).catch(() => {})
    api.sessionUser().then(r => setUserName(r.user?.name ?? null)).catch(() => {})
  }, [])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  // Greet the signed-in operator; fall back to a neutral salutation when
  // browsing without an account rather than showing the app's own name.
  const firstName = userName?.trim().split(/\s+/)[0]

  // Real metrics only exist after a completed enrichment run. Before that the
  // dashboard shows the actual dataset state and honest "no run yet" placeholders.
  const hasRun = !!state && !state.demoMode && products.length > 0
  const dataset = state?.dataset ?? null
  const lastRun = state?.lastRun ?? null

  // ── Derived from persisted state only ──────────────────────────────────────
  const derived = (() => {
    if (!hasRun) return null
    const attrCount = (status: string) => products.reduce((s, p) => s + p.attributes.filter(a => a.status === status).length, 0)
    const pctOf = (f: (p: EnrichedProduct) => number) =>
      Math.round((products.reduce((s, p) => s + f(p), 0) / products.length) * 100)
    const validated = products.filter(p => p.status === 'Validated').length
    return {
      enrichedCount: products.length,
      pending: Math.max((dataset?.count ?? products.length) - products.length, 0),
      failed: lastRun?.failed ?? 0,
      needsReview: products.filter(p => p.status !== 'Validated').length,
      conflicts: attrCount('Conflicting'),
      unknownAttrs: attrCount('Unknown'),
      completeness: pctOf(p => p.completeness),
      confidence: pctOf(p => p.confidence),
      coverage: pctOf(p => p.sourceCoverage),
      avgIq: Math.round(products.reduce((s, p) => s + p.iqScore, 0) / products.length),
      validated,
      validationPct: Math.round((validated / products.length) * 100),
    }
  })()

  const metrics: Metrics = hasRun && derived
    ? {
        totalProducts: (dataset?.count ?? products.length).toLocaleString(),
        totalProductsNote: dataset ? dataset.sourceName : 'enriched records',
        enrichedProducts: `${derived.enrichedCount.toLocaleString()}${dataset ? ` (${Math.round((derived.enrichedCount / dataset.count) * 100)}% of dataset)` : ''}`,
        needsReview: String(derived.needsReview),
        conflicts: String(derived.conflicts),
        avgIq: `${derived.avgIq}/100`,
        avgCompleteness: `${derived.completeness}%`,
      }
    : {
        totalProducts: dataset ? dataset.count.toLocaleString() : '—',
        totalProductsNote: dataset ? `Loaded from ${dataset.sourceName}` : 'No dataset loaded',
        enrichedProducts: '—',
        needsReview: '—',
        conflicts: '—',
        avgIq: '—',
        avgCompleteness: '—',
      }

  const metricCards = [
    { label: 'Total Products', value: metrics.totalProducts, note: metrics.totalProductsNote, icon: PackageCheck, color: 'text-primary' },
    { label: 'Enriched Products', value: metrics.enrichedProducts, note: hasRun ? 'via enrichment pipeline' : 'No enrichment run yet', icon: Sparkles, color: 'text-success' },
    { label: 'Pending', value: hasRun && derived ? String(derived.pending) : '—', note: hasRun ? 'rows not yet enriched' : 'No enrichment run yet', icon: Clock, color: 'text-muted-foreground' },
    { label: 'Failed', value: hasRun && derived ? String(derived.failed) : '—', note: hasRun ? 'captured per-product errors' : 'No enrichment run yet', icon: XCircle, color: 'text-destructive' },
    { label: 'Needs Review', value: metrics.needsReview, note: hasRun ? 'human-in-the-loop queue' : 'No enrichment run yet', icon: AlertTriangle, color: 'text-warning' },
    { label: 'Data Conflicts', value: metrics.conflicts, note: hasRun ? 'both sources preserved' : 'No enrichment run yet', icon: FileWarning, color: 'text-destructive' },
    { label: 'Unknown Attributes', value: hasRun && derived ? String(derived.unknownAttrs) : '—', note: hasRun ? 'no evidence found — left null' : 'No enrichment run yet', icon: CircleSlash, color: 'text-muted-foreground' },
    { label: 'Avg Product IQ', value: metrics.avgIq, note: hasRun ? 'computed from evidence' : 'No enrichment run yet', icon: CircleGauge, color: 'text-primary' },
    { label: 'Completeness', value: metrics.avgCompleteness, note: hasRun ? 'probed specs with values' : 'No enrichment run yet', icon: TrendingUp, color: 'text-success' },
    { label: 'Confidence', value: hasRun && derived ? `${derived.confidence}%` : '—', note: hasRun ? 'evidence-weighted average' : 'No enrichment run yet', icon: ShieldCheck, color: 'text-success' },
    { label: 'Evidence Coverage', value: hasRun && derived ? `${derived.coverage}%` : '—', note: hasRun ? 'attributes backed by indexed documents' : 'No enrichment run yet', icon: Database, color: 'text-primary' },
    { label: 'Validation State', value: hasRun && issueStats ? (issueStats.total === 0 ? 'Clear' : `${issueStats.open} open`) : '—', note: hasRun && issueStats ? `${issueStats.total} issue(s) detected · ${issueStats.open} open` : 'No enrichment run yet', icon: ListChecks, color: hasRun && issueStats?.open === 0 ? 'text-success' : 'text-warning' },
  ]

  const health = hasRun && derived
    ? [
        { label: 'Completeness', value: derived.completeness, tone: 'bg-primary', detail: 'Probed specifications with values' },
        { label: 'Confidence', value: derived.confidence, tone: 'bg-success', detail: 'Evidence-weighted attribute confidence' },
        { label: 'Validation status', value: derived.validationPct, tone: 'bg-warning', detail: `${derived.validated} products validated` },
        { label: 'Source coverage', value: derived.coverage, tone: 'bg-primary', detail: 'Attributes backed by indexed documents' },
      ]
    : null

  const attention: AttentionItem[] = !hasRun
    ? []
    : products
        .filter(p => p.status !== 'Validated')
        .sort((a, b) => a.iqScore - b.iqScore)
        .slice(0, 6)
        .map(p => {
          const conflict = p.attributes.find(a => a.status === 'Conflicting')
          const unknown = p.attributes.find(a => a.status === 'Unknown')
          return {
            sku: p.Mfg_Part_Num,
            product: p.Part_Desc || p.Mfg_Part_Num,
            issue: conflict ? `Conflict: ${conflict.attribute}` : unknown ? `Unresolved: ${unknown.attribute}` : p.sourceCoverage === 0 ? 'No document coverage' : 'Low confidence values',
            confidence: `${Math.round(p.confidence * 100)}%`,
            iq: p.iqScore,
            status: p.status === 'Investigate' ? 'Investigate' : 'Review',
            tone: conflict ? 'danger' : p.status === 'Investigate' ? 'info' : 'warning',
          }
        })

  const avgIq = hasRun ? Math.round(products.reduce((s, p) => s + p.iqScore, 0) / products.length) : null

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1440px] space-y-6 px-5 py-6 lg:px-8">
        <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{firstName ? `${greeting}, ${firstName}` : greeting}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Monitor catalog quality, evidence coverage, and enrichment operations.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-medium ${hasRun ? 'border-success/35 bg-success/10 text-success' : 'border-border-subtle bg-muted text-muted-foreground'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${hasRun ? 'bg-success' : 'bg-faint'}`} />
              {hasRun ? `Processed · ${products.length.toLocaleString()} enriched` : 'No enrichment run yet'}
            </span>
            {!hasRun && dataset && (
              <span className="inline-flex items-center gap-2 rounded border border-border bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                <Database className="size-3.5" />
                Dataset loaded · {dataset.count.toLocaleString()} products
              </span>
            )}
            <Button asChild size="sm">
              <Link href="/app/intelligence">
                <Sparkles className="size-4" />Generate intelligence
              </Link>
            </Button>
          </div>
        </header>

        <section aria-label="Catalog metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {metricCards.map(metric => {
            const Icon = metric.icon
            return (
              <Card key={metric.label} className="gap-3 rounded-md border-border/80 py-4 shadow-none transition-shadow hover:shadow-md">
                <CardContent className="px-4">
                  <div className="flex items-start justify-between">
                    <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
                    <Icon className={`size-4 ${metric.color}`} />
                  </div>
                  <p className="mt-3 text-2xl font-semibold tracking-tight">{metric.value}</p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground" title={metric.note}>{metric.note}</p>
                </CardContent>
              </Card>
            )
          })}
        </section>

        {lastRun && (
          <Card className="rounded-md border-border/80 shadow-none">
            <CardContent className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                {(() => {
                  const tone =
                    lastRun.status === 'completed' ? 'bg-success/10 text-success border-success/35'
                    : lastRun.status === 'failed' ? 'bg-destructive/10 text-destructive border-destructive/35'
                    : 'bg-warning/10 text-warning border-warning/35'
                  return (
                    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium capitalize ${tone}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${lastRun.status === 'completed' ? 'bg-success' : lastRun.status === 'failed' ? 'bg-destructive' : 'animate-pulse bg-warning'}`} />
                      {lastRun.status}
                    </span>
                  )
                })()}
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Activity className="size-3.5 text-muted-foreground" />
                    Latest enrichment run
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {lastRun.id.slice(0, 8)} · started {new Date(lastRun.createdAt).toLocaleString()} · updated {new Date(lastRun.updatedAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-5">
                <div className="text-right text-xs">
                  <p className="font-mono text-sm font-semibold">{lastRun.processed.toLocaleString()} / {lastRun.total.toLocaleString()}</p>
                  <p className="text-muted-foreground">rows processed</p>
                </div>
                <div className="w-40">
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${lastRun.status === 'failed' ? 'bg-destructive' : lastRun.status === 'completed' ? 'bg-success' : 'bg-warning'}`}
                      style={{ width: `${lastRun.total ? Math.round((lastRun.processed / lastRun.total) * 100) : 0}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                    <span className="text-success">{lastRun.succeeded.toLocaleString()} ok</span>
                    <span className={lastRun.failed > 0 ? 'font-medium text-destructive' : ''}>{lastRun.failed.toLocaleString()} failed</span>
                    <span>{Math.max(lastRun.total - lastRun.processed, 0).toLocaleString()} pending</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
          <Card className="rounded-md border-border/80 shadow-none">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
              <div>
                <CardTitle className="text-sm">Catalog Health</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">Quality signals across the active industrial catalog</p>
              </div>
              <Link href="/app/catalog" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                View catalog <ArrowRight className="size-3.5" />
              </Link>
            </CardHeader>
            {health ? (
              <CardContent className="grid gap-4 px-5 py-5 sm:grid-cols-2">
                {health.map(h => (
                  <HealthBar key={h.label} {...h} />
                ))}
              </CardContent>
            ) : (
              <CardContent className="px-5 py-8">
                <p className="text-sm font-medium">No enrichment run yet</p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  Load a dataset and run a batch from Product Intelligence — quality signals here are computed from that run, never estimated.
                </p>
              </CardContent>
            )}
          </Card>

          <Card className="rounded-md border-border bg-elevated shadow-none">
            <CardHeader className="px-5 py-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-primary" />
                <CardTitle className="text-sm">Product IQ snapshot</CardTitle>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Transparent scoring keeps every commerce record accountable.</p>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="flex items-end gap-3">
                <span className="text-5xl font-semibold tracking-tight text-primary">{avgIq ?? '—'}</span>
                <span className="pb-1 text-sm text-muted-foreground">{hasRun ? '/ 100 average' : 'No enrichment run yet'}</span>
              </div>
              {hasRun && (
                <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border-subtle pt-4 text-xs">
                  <div>
                    <p className="text-faint">Completeness</p>
                    <p className="mt-1 font-semibold">{health?.[0].value}%</p>
                  </div>
                  <div>
                    <p className="text-faint">Confidence</p>
                    <p className="mt-1 font-semibold">{health?.[1].value}%</p>
                  </div>
                  <div>
                    <p className="text-faint">Coverage</p>
                    <p className="mt-1 font-semibold">{health?.[3].value}%</p>
                  </div>
                </div>
              )}
              <Link href="/app/intelligence" className="mt-5 flex items-center justify-between border-t border-border-subtle pt-4 text-xs font-medium text-primary hover:text-primary-hover">
                Inspect scored record <ChevronRight className="size-4" />
              </Link>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-md border-border/80 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
            <div>
              <CardTitle className="text-sm">Products Requiring Attention{hasRun ? ` (${attention.length})` : ''}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Human review keeps uncertain intelligence out of commerce feeds.</p>
            </div>
            <Link href="/app/validation" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Open validation queue <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Issue</th>
                  <th className="px-4 py-3 font-medium">Confidence</th>
                  <th className="px-4 py-3 font-medium">Product IQ</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {attention.map(item => (
                  <tr key={item.sku} className="transition-colors hover:bg-muted/30">
                    <td className="max-w-[320px] truncate px-5 py-3.5 font-medium" title={item.product}>{item.product}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">{item.sku}</td>
                    <td className="px-4 py-3.5 text-muted-foreground">{item.issue}</td>
                    <td className="px-4 py-3.5 font-mono text-xs">{item.confidence}</td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold">{item.iq}</span>
                      <span className="text-muted-foreground">/100</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill tone={item.tone}>{item.status}</StatusPill>
                    </td>
                  </tr>
                ))}
                {attention.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-muted-foreground">
                      {hasRun ? 'All enriched records passed validation thresholds.' : 'No enrichment run yet — attention items appear after your first batch.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <Database className="size-3.5" />
          {hasRun
            ? 'Statistics from the latest enrichment run. Unsupported specifications remain Unknown — never invented.'
            : dataset
              ? `Showing real dataset state (${dataset.count.toLocaleString()} products). Enrichment metrics appear after your first run — nothing is estimated.`
              : 'No dataset loaded yet. Load or upload one from Product Intelligence to begin.'}
        </div>
      </div>
    </div>
  )
}

function StatusPill({ children, tone }: { children: string; tone: AttentionItem['tone'] }) {
  const styles = { warning: 'bg-warning/10 text-warning border-warning/35', danger: 'bg-destructive/10 text-destructive border-destructive/35', info: 'bg-primary/10 text-primary border-primary/35' }
  return <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${styles[tone]}`}>{children}</span>
}

function HealthBar({ label, value, tone, detail }: { label: string; value: number; tone: string; detail: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-muted-foreground">{value}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${value}%` }} />
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">{detail}</p>
    </div>
  )
}
