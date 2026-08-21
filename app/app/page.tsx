'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  CircleGauge,
  Database,
  FileWarning,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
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
  enrichedProducts: string
  needsReview: string
  conflicts: string
  avgIq: string
  avgCompleteness: string
}

const DEMO_METRICS: Metrics = {
  totalProducts: '1,284',
  enrichedProducts: '1,042',
  needsReview: '87',
  conflicts: '34',
  avgIq: '91/100',
  avgCompleteness: '94%',
}

const DEMO_ATTENTION: AttentionItem[] = [
  { product: 'SKF 6205-2RS1 Deep Groove Bearing', sku: '6205-2RS1', issue: 'Weight conflict', confidence: '91%', iq: 94, status: 'Review', tone: 'warning' },
  { product: 'Siemens 1LE1001 Motor', sku: '1LE1001-1AB23', issue: 'Missing temperature', confidence: '87%', iq: 88, status: 'Incomplete', tone: 'danger' },
  { product: 'SICK IME18-08BPSZT0S Sensor', sku: 'IME18-08BPSZT0S', issue: 'Category mismatch', confidence: '79%', iq: 76, status: 'Investigate', tone: 'info' },
  { product: 'Grundfos CR 10-4 Pump', sku: 'CR10-4', issue: 'Low source coverage', confidence: '84%', iq: 82, status: 'Review', tone: 'warning' },
]

export default function DashboardHome() {
  const [state, setState] = useState<AppState | null>(null)
  const [products, setProducts] = useState<EnrichedProduct[]>([])

  useEffect(() => {
    api.state().then(setState).catch(() => {})
    api.products().then(r => setProducts(r.products)).catch(() => {})
  }, [])

  const isDemo = !state || state.demoMode || products.length === 0

  const metrics: Metrics = isDemo
    ? DEMO_METRICS
    : (() => {
        const conflicts = products.reduce((s, p) => s + p.attributes.filter(a => a.status === 'Conflicting').length, 0)
        const needsReview = products.filter(p => p.status !== 'Validated').length
        return {
          totalProducts: (state?.dataset?.count ?? products.length).toLocaleString(),
          enrichedProducts: `${products.length.toLocaleString()}${state?.dataset ? ` (${Math.round((products.length / state.dataset.count) * 100)}% of dataset)` : ''}`,
          needsReview: String(needsReview),
          conflicts: String(conflicts),
          avgIq: `${Math.round(products.reduce((s, p) => s + p.iqScore, 0) / products.length)}/100`,
          avgCompleteness: `${Math.round((products.reduce((s, p) => s + p.completeness, 0) / products.length) * 100)}%`,
        }
      })()

  const metricCards = [
    { label: 'Total Products', value: metrics.totalProducts, note: state?.dataset ? state.dataset.sourceName : '+8.4% vs last cycle', icon: PackageCheck, color: 'text-primary' },
    { label: 'Enriched Products', value: metrics.enrichedProducts, note: isDemo ? '81.2% of catalog' : 'via enrichment pipeline', icon: Sparkles, color: 'text-emerald-600' },
    { label: 'Needs Review', value: metrics.needsReview, note: isDemo ? '12 high priority' : 'human-in-the-loop queue', icon: AlertTriangle, color: 'text-amber-600' },
    { label: 'Data Conflicts', value: metrics.conflicts, note: isDemo ? '9 unresolved' : 'both sources preserved', icon: FileWarning, color: 'text-rose-600' },
    { label: 'Avg Product IQ', value: metrics.avgIq, note: isDemo ? '+3.2 pts this month' : 'computed from evidence', icon: CircleGauge, color: 'text-primary' },
    { label: 'Avg Completeness', value: metrics.avgCompleteness, note: isDemo ? 'Above 90% target' : 'probed specs with values', icon: TrendingUp, color: 'text-emerald-600' },
  ]

  const health = isDemo
    ? [
        { label: 'Completeness', value: 94, tone: 'bg-primary', detail: '1,207 products above target' },
        { label: 'Confidence', value: 91, tone: 'bg-emerald-500', detail: 'Evidence-backed attributes' },
        { label: 'Validation status', value: 88, tone: 'bg-amber-500', detail: '1,130 products validated' },
        { label: 'Source coverage', value: 86, tone: 'bg-sky-500', detail: 'Datasheets + catalogs indexed' },
      ]
    : (() => {
        const pct = (f: (p: EnrichedProduct) => number) => Math.round((products.reduce((s, p) => s + f(p), 0) / products.length) * 100)
        return [
          { label: 'Completeness', value: pct(p => p.completeness), tone: 'bg-primary', detail: 'Probed specifications with values' },
          { label: 'Confidence', value: pct(p => p.confidence), tone: 'bg-emerald-500', detail: 'Evidence-weighted attribute confidence' },
          { label: 'Validation status', value: Math.round((products.filter(p => p.status === 'Validated').length / products.length) * 100), tone: 'bg-amber-500', detail: `${products.filter(p => p.status === 'Validated').length} products validated` },
          { label: 'Source coverage', value: pct(p => p.sourceCoverage), tone: 'bg-sky-500', detail: 'Attributes backed by indexed documents' },
        ]
      })()

  const attention: AttentionItem[] = isDemo
    ? DEMO_ATTENTION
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

  const avgIq = isDemo ? 91 : Math.round(products.reduce((s, p) => s + p.iqScore, 0) / products.length)

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1440px] space-y-6 px-5 py-6 lg:px-8">
        <header className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Product intelligence command center</p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Good morning, ProductIntel</h1>
            <p className="mt-1 text-sm text-muted-foreground">Monitor catalog quality, evidence coverage, and enrichment operations.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-medium ${isDemo ? 'border-slate-200 bg-slate-50 text-slate-600' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${isDemo ? 'bg-slate-400' : 'bg-emerald-500'}`} />
              {isDemo ? 'Demo data — no run yet' : `Processed · ${products.length.toLocaleString()} enriched`}
            </span>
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

        <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
          <Card className="rounded-md border-border/80 shadow-none">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
              <div>
                <CardTitle className="text-sm">Catalog Health</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">Quality signals across the active industrial catalog{isDemo ? ' (demo)' : ''}</p>
              </div>
              <Link href="/app/catalog" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                View catalog <ArrowRight className="size-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              {health.map(h => (
                <HealthBar key={h.label} {...h} />
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-md border-border/80 bg-primary text-primary-foreground shadow-none">
            <CardHeader className="px-5 py-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-5" />
                <CardTitle className="text-sm">Product IQ snapshot</CardTitle>
              </div>
              <p className="mt-2 text-xs text-primary-foreground/70">Transparent scoring keeps every commerce record accountable.</p>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="flex items-end gap-3">
                <span className="text-5xl font-semibold tracking-tight">{avgIq}</span>
                <span className="pb-1 text-sm text-primary-foreground/70">/ 100 average</span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-primary-foreground/15 pt-4 text-xs">
                <div>
                  <p className="text-primary-foreground/60">Completeness</p>
                  <p className="mt-1 font-semibold">{health[0].value}%</p>
                </div>
                <div>
                  <p className="text-primary-foreground/60">Confidence</p>
                  <p className="mt-1 font-semibold">{health[1].value}%</p>
                </div>
                <div>
                  <p className="text-primary-foreground/60">Coverage</p>
                  <p className="mt-1 font-semibold">{health[3].value}%</p>
                </div>
              </div>
              <Link href="/app/intelligence" className="mt-5 flex items-center justify-between border-t border-primary-foreground/15 pt-4 text-xs font-medium hover:text-primary-foreground/80">
                Inspect scored record <ChevronRight className="size-4" />
              </Link>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-md border-border/80 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
            <div>
              <CardTitle className="text-sm">Products Requiring Attention{isDemo ? '' : ` (${attention.length})`}</CardTitle>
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
                      All enriched records passed validation thresholds.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <Database className="size-3.5" />
          {isDemo
            ? 'Demo sources are clearly labeled throughout ProductIntel. No technical values are silently invented.'
            : `Live statistics from the latest enrichment run. Unsupported specifications remain Unknown — never invented.`}
        </div>
      </div>
    </div>
  )
}

function StatusPill({ children, tone }: { children: string; tone: AttentionItem['tone'] }) {
  const styles = { warning: 'bg-amber-50 text-amber-700 border-amber-200', danger: 'bg-rose-50 text-rose-700 border-rose-200', info: 'bg-blue-50 text-blue-700 border-blue-200' }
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
