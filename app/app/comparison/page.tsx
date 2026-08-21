'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, Check, ChevronDown, HelpCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { EnrichedProduct } from '@/types/rag'
import { api } from '@/lib/client/api'
import { parseNumeric } from '@/lib/enrich/normalize'

interface CompareRow {
  attribute: string
  a: string | null
  b: string | null
  signal: 'match' | 'diff' | 'missing'
}

function valuesMatch(a: string | null, b: string | null): boolean {
  if (!a || !b) return false
  const na = parseNumeric(a)
  const nb = parseNumeric(b)
  if (na !== null && nb !== null) {
    const scale = Math.max(Math.abs(na), Math.abs(nb), 1)
    return Math.abs(na - nb) / scale <= 0.005
  }
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export default function ComparisonPage() {
  const [products, setProducts] = useState<EnrichedProduct[]>([])
  const [skuA, setSkuA] = useState('')
  const [skuB, setSkuB] = useState('')

  useEffect(() => {
    api
      .products()
      .then(r => {
        setProducts(r.products)
        if (r.products.length >= 1) setSkuA(r.products[0].Mfg_Part_Num)
        if (r.products.length >= 2) setSkuB(r.products[1].Mfg_Part_Num)
      })
      .catch(() => {})
  }, [])

  const { rows, summary } = useMemo(() => {
    const a = products.find(p => p.Mfg_Part_Num === skuA)
    const b = products.find(p => p.Mfg_Part_Num === skuB)
    if (!a || !b) return { rows: [] as CompareRow[], summary: null }

    const labels = new Map<string, string>()
    for (const attr of [...a.attributes, ...b.attributes]) {
      if (attr.value !== null) labels.set(attr.attribute.toLowerCase(), attr.attribute)
    }

    const cmpRows: CompareRow[] = []
    for (const [, label] of [...labels.entries()].sort((x, y) => x[1].localeCompare(y[1]))) {
      const av = a.attributes.find(x => x.attribute.toLowerCase() === label.toLowerCase())
      const bv = b.attributes.find(x => x.attribute.toLowerCase() === label.toLowerCase())
      const aVal = av?.value ?? null
      const bVal = bv?.value ?? null
      cmpRows.push({
        attribute: label,
        a: aVal,
        b: bVal,
        signal: !aVal || !bVal ? 'missing' : valuesMatch(aVal, bVal) ? 'match' : 'diff',
      })
    }

    const matches = cmpRows.filter(r => r.signal === 'match').length
    const diffs = cmpRows.filter(r => r.signal === 'diff').length
    const missing = cmpRows.filter(r => r.signal === 'missing').length

    // Deterministic summary — states observed facts only, no invented conclusions.
    const diffList = cmpRows.filter(r => r.signal === 'diff').map(r => r.attribute)
    const missingList = cmpRows.filter(r => r.signal === 'missing').map(r => r.attribute)
    const parts = [
      `${matches} matching value(s)`,
      diffs > 0 ? `${diffs} difference(s): ${diffList.join(', ')}` : 'no differences',
      missing > 0 ? `${missing} not established for one or both products: ${missingList.join(', ')}` : '',
    ].filter(Boolean)

    return {
      rows: cmpRows,
      summary: {
        text: `Compared on evidence-backed attributes. ${parts.join(' · ')}.`,
        matches,
        diffs,
        missing,
      },
    }
  }, [products, skuA, skuB])

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-6 lg:px-8">
        <header className="border-b border-border pb-5">
          <Link href="/app" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Dashboard
          </Link>
          <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Technical decision support</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Product Comparison</h1>
          <p className="mt-1 text-sm text-muted-foreground">Compare normalized specifications with evidence-backed signals.</p>
        </header>

        {products.length < 2 ? (
          <Card className="rounded-md border-dashed shadow-none">
            <CardContent className="flex flex-col items-center py-16 text-center">
              <HelpCircle className="size-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-semibold">Need at least two enriched products</p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Run a batch enrichment from the Product Intelligence page — comparisons use actual normalized attributes and never invent compatibility conclusions.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <ProductSelect label="Product A" value={skuA} options={products} onChange={setSkuA} />
              <ProductSelect label="Product B" value={skuB} options={products} onChange={setSkuB} />
            </div>

            <Card className="rounded-md border-border/80 shadow-none">
              <CardHeader className="border-b border-border/70 px-5 py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm">Specification comparison</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">Normalized values from extracted evidence.</p>
                  </div>
                  <div className="flex gap-3 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Check className="size-3 text-emerald-600" /> Match</span>
                    <span className="inline-flex items-center gap-1"><AlertTriangle className="size-3 text-amber-600" /> Difference</span>
                    <span className="inline-flex items-center gap-1"><HelpCircle className="size-3 text-slate-500" /> Missing</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto px-0">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-medium">Specification</th>
                      <th className="px-5 py-3 font-medium">{skuA}</th>
                      <th className="px-5 py-3 font-medium">{skuB}</th>
                      <th className="px-5 py-3 font-medium">Signal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {rows.map(r => (
                      <tr key={r.attribute} className="hover:bg-muted/30">
                        <td className="px-5 py-3 font-medium">{r.attribute}</td>
                        <td className="px-5 py-3 font-mono">{r.a ?? <span className="text-muted-foreground">Not found</span>}</td>
                        <td className="px-5 py-3 font-mono">{r.b ?? <span className="text-muted-foreground">Not found</span>}</td>
                        <td className="px-5 py-3">
                          {r.signal === 'match' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600"><Check className="size-3.5" /> Matching</span>
                          ) : r.signal === 'diff' ? (
                            <span className="inline-flex items-center gap-1 text-amber-600"><AlertTriangle className="size-3.5" /> Different</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-muted-foreground"><HelpCircle className="size-3.5" /> Missing</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-10 text-center text-muted-foreground">
                          These records have no populated attributes in common yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            {summary && (
              <Card className="rounded-md border-primary/25 bg-primary/[0.025] shadow-none">
                <CardContent className="flex gap-4 px-5 py-5">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded bg-primary text-primary-foreground">
                    <Check className="size-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Compatibility Summary</p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{summary.text}</p>
                    <p className="mt-3 text-xs font-medium text-primary">
                      Supporting signals: {summary.matches} matching · {summary.diffs} differences · {summary.missing} missing
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function ProductSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: EnrichedProduct[]
  onChange: (sku: string) => void
}) {
  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardContent className="px-4 py-4">
        <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <div className="relative">
          <select
            value={value}
            onChange={e => onChange(e.target.value)}
            className="w-full appearance-none rounded border border-input bg-background px-3 py-2 pr-8 text-left text-sm hover:bg-muted/40"
            aria-label={label}
          >
            {options.map(p => (
              <option key={p.id} value={p.Mfg_Part_Num}>
                {p.Part_Desc || p.Mfg_Part_Num} · {p.Mfg_Part_Num}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  )
}
