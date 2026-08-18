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

type AttentionItem = { product: string; sku: string; issue: string; confidence: string; iq: number; status: string; tone: 'warning' | 'danger' | 'info' }
const attention: AttentionItem[] = [
  { product: 'SKF 6205-2RS1 Deep Groove Bearing', sku: '6205-2RS1', issue: 'Weight conflict', confidence: '91%', iq: 94, status: 'Review', tone: 'warning' },
  { product: 'Siemens 1LE1001 Motor', sku: '1LE1001-1AB23', issue: 'Missing temperature', confidence: '87%', iq: 88, status: 'Incomplete', tone: 'danger' },
  { product: 'SICK IME18-08BPSZT0S Sensor', sku: 'IME18-08BPSZT0S', issue: 'Category mismatch', confidence: '79%', iq: 76, status: 'Investigate', tone: 'info' },
  { product: 'Grundfos CR 10-4 Pump', sku: 'CR10-4', issue: 'Low source coverage', confidence: '84%', iq: 82, status: 'Review', tone: 'warning' },
]

const metrics = [
  { label: 'Total Products', value: '1,284', note: '+8.4% vs last cycle', icon: PackageCheck, color: 'text-primary' },
  { label: 'Enriched Products', value: '1,042', note: '81.2% of catalog', icon: Sparkles, color: 'text-emerald-600' },
  { label: 'Needs Review', value: '87', note: '12 high priority', icon: AlertTriangle, color: 'text-amber-600' },
  { label: 'Data Conflicts', value: '34', note: '9 unresolved', icon: FileWarning, color: 'text-rose-600' },
  { label: 'Avg Product IQ', value: '91/100', note: '+3.2 pts this month', icon: CircleGauge, color: 'text-primary' },
  { label: 'Avg Completeness', value: '94%', note: 'Above 90% target', icon: TrendingUp, color: 'text-emerald-600' },
]

function StatusPill({ children, tone }: { children: string; tone: AttentionItem['tone'] }) {
  const styles = { warning: 'bg-amber-50 text-amber-700 border-amber-200', danger: 'bg-rose-50 text-rose-700 border-rose-200', info: 'bg-blue-50 text-blue-700 border-blue-200' }
  return <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${styles[tone]}`}>{children}</span>
}

export default function DashboardHome() {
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
            <span className="inline-flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Demo data synced
            </span>
            <Button asChild size="sm">
              <Link href="/app/intelligence">
                <Sparkles className="size-4" />Generate intelligence
              </Link>
            </Button>
          </div>
        </header>

        <section aria-label="Catalog metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {metrics.map(metric => {
            const Icon = metric.icon
            return (
              <Card key={metric.label} className="gap-3 rounded-md border-border/80 py-4 shadow-none transition-shadow hover:shadow-md">
                <CardContent className="px-4">
                  <div className="flex items-start justify-between">
                    <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
                    <Icon className={`size-4 ${metric.color}`} />
                  </div>
                  <p className="mt-3 text-2xl font-semibold tracking-tight">{metric.value}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{metric.note}</p>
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
                <p className="mt-1 text-xs text-muted-foreground">Quality signals across the active industrial catalog</p>
              </div>
              <Link href="/app/catalog" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                View catalog <ArrowRight className="size-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="grid gap-4 px-5 py-5 sm:grid-cols-2">
              <HealthBar label="Completeness" value={94} tone="bg-primary" detail="1,207 products above target" />
              <HealthBar label="Confidence" value={91} tone="bg-emerald-500" detail="Evidence-backed attributes" />
              <HealthBar label="Validation status" value={88} tone="bg-amber-500" detail="1,130 products validated" />
              <HealthBar label="Source coverage" value={86} tone="bg-sky-500" detail="Datasheets + catalogs indexed" />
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
                <span className="text-5xl font-semibold tracking-tight">91</span>
                <span className="pb-1 text-sm text-primary-foreground/70">/ 100 average</span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-primary-foreground/15 pt-4 text-xs">
                <div>
                  <p className="text-primary-foreground/60">Completeness</p>
                  <p className="mt-1 font-semibold">94%</p>
                </div>
                <div>
                  <p className="text-primary-foreground/60">Confidence</p>
                  <p className="mt-1 font-semibold">95%</p>
                </div>
                <div>
                  <p className="text-primary-foreground/60">Consistency</p>
                  <p className="mt-1 font-semibold">94%</p>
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
              <CardTitle className="text-sm">Products Requiring Attention</CardTitle>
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
                    <td className="px-5 py-3.5 font-medium">{item.product}</td>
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
              </tbody>
            </table>
          </CardContent>
        </Card>

        <div className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <Database className="size-3.5" /> Demo sources are clearly labeled throughout ProductIntel. No technical values are silently invented.
        </div>
      </div>
    </div>
  )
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
