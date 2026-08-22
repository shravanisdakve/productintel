'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronLeft, ChevronRight, Database, Filter, Loader2, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { EnrichedProduct } from '@/types/rag'
import { api } from '@/lib/client/api'

type StatusFilter = 'all' | 'Validated' | 'Needs review' | 'Invalid'
type SortKey = 'iq-desc' | 'iq-asc' | 'name' | 'sku'

const PAGE_SIZE = 25

const STATUS_STYLES: Record<string, string> = {
  Validated: 'border-success/35 bg-success/10 text-success',
  'Needs review': 'border-warning/35 bg-warning/10 text-warning',
  Invalid: 'border-destructive/35 bg-destructive/10 text-destructive',
}

export default function CatalogPage() {
  const [products, setProducts] = useState<EnrichedProduct[] | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sort, setSort] = useState<SortKey>('iq-desc')
  const [page, setPage] = useState(1)

  useEffect(() => {
    api
      .products()
      .then(r => setProducts(r.products))
      .catch(() => setProducts([]))
  }, [])

  const filtered = useMemo(() => {
    if (!products) return []
    const q = query.toLowerCase()
    const list = products.filter(p =>
      [p.Part_Desc, p.Mfg_Part_Num, p.manufacturerName ?? '', p.brandName ?? '', p.category.fine ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
    const byStatus = status === 'all' ? list : list.filter(p => p.status === status)
    return byStatus.sort((a, b) => {
      switch (sort) {
        case 'iq-desc': return b.iqScore - a.iqScore || a.Mfg_Part_Num.localeCompare(b.Mfg_Part_Num)
        case 'iq-asc': return a.iqScore - b.iqScore || a.Mfg_Part_Num.localeCompare(b.Mfg_Part_Num)
        case 'name': return (a.Part_Desc || a.Mfg_Part_Num).localeCompare(b.Part_Desc || b.Mfg_Part_Num)
        case 'sku': return a.Mfg_Part_Num.localeCompare(b.Mfg_Part_Num)
      }
    })
  }, [products, query, status, sort])

  // Reset to first page whenever the result set changes shape
  useEffect(() => setPage(1), [query, status, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const avgIq =
    products && products.length > 0 ? Math.round(products.reduce((s, p) => s + p.iqScore, 0) / products.length) : null

  const selectCls =
    'h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary'

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1440px] space-y-6 px-5 py-6 lg:px-8">
        <header className="border-b border-border pb-5">
          <Link href="/app" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Dashboard
          </Link>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Commerce-ready records</p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">Product Catalog</h1>
              <p className="mt-1 text-sm text-muted-foreground">Search, filter, and review enriched products across your industrial catalog.</p>
            </div>
            <Button asChild size="sm">
              <Link href="/app/intelligence">Add product intelligence</Link>
            </Button>
          </div>
        </header>

        {products === null ? (
          <Card className="rounded-md border-border/80 shadow-none">
            <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading enriched records…
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Controls */}
            <Card className="rounded-md border-border/80 shadow-none">
              <CardContent className="flex flex-wrap items-center gap-2 px-5 py-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input id="catalog-search" name="catalogSearch" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search product, SKU, manufacturer…" className="h-8 pl-8 text-xs" />
                </div>
                <select value={status} onChange={e => setStatus(e.target.value as StatusFilter)} className={selectCls} aria-label="Filter by validation status">
                  <option value="all">All statuses</option>
                  <option value="Validated">Validated</option>
                  <option value="Needs review">Needs review</option>
                  <option value="Invalid">Invalid</option>
                </select>
                <select value={sort} onChange={e => setSort(e.target.value as SortKey)} className={selectCls} aria-label="Sort">
                  <option value="iq-desc">IQ high → low</option>
                  <option value="iq-asc">IQ low → high</option>
                  <option value="name">Name A → Z</option>
                  <option value="sku">SKU A → Z</option>
                </select>
              </CardContent>
            </Card>

            <Card className="rounded-md border-border/80 shadow-none">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
                <CardTitle className="text-sm">
                  Enriched products <span className="ml-1 font-mono text-xs text-muted-foreground">{filtered.length.toLocaleString()}</span>
                  {avgIq !== null && <span className="ml-3 font-mono text-xs text-muted-foreground">avg IQ {avgIq}/100</span>}
                </CardTitle>
                {pageCount > 1 && (
                  <div className="flex items-center gap-2 text-xs">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage <= 1} aria-label="Previous page">
                      <ChevronLeft className="size-3.5" />
                    </Button>
                    <span className="font-mono text-muted-foreground">
                      {safePage} / {pageCount}
                    </span>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(pageCount, p + 1))} disabled={safePage >= pageCount} aria-label="Next page">
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                )}
              </CardHeader>

              {/* Desktop table */}
              <CardContent className="hidden overflow-x-auto px-0 md:block">
                <table className="w-full min-w-[900px] text-left text-xs">
                  <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      {['Product', 'SKU', 'Manufacturer', 'Category', 'Completeness', 'Confidence', 'Product IQ', 'Validation status'].map(h => (
                        <th key={h} className="px-5 py-3 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {pageItems.map(p => (
                      <tr key={`${p.id}-${p['#idx']}`} className="transition-colors hover:bg-muted/30">
                        <td className="max-w-[280px] truncate px-5 py-3.5 font-medium" title={p.Part_Desc}>{p.Part_Desc || p.Mfg_Part_Num}</td>
                        <td className="px-5 py-3.5 font-mono text-muted-foreground">{p.Mfg_Part_Num}</td>
                        <td className="px-5 py-3.5">{p.manufacturerName ?? '—'}</td>
                        <td className="px-5 py-3.5 text-muted-foreground">{p.category.fine ?? 'Uncategorized'}</td>
                        <td className="px-5 py-3.5 font-mono">{Math.round(p.completeness * 100)}%</td>
                        <td className="px-5 py-3.5 font-mono">{Math.round(p.confidence * 100)}%</td>
                        <td className="px-5 py-3.5 font-semibold">
                          {p.iqScore}
                          <span className="font-normal text-muted-foreground">/100</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={p.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>

              {/* Mobile cards */}
              <CardContent className="grid gap-3 px-5 py-4 md:hidden">
                {pageItems.map(p => (
                  <div key={`${p.id}-${p['#idx']}`} className="rounded-md border border-border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium leading-snug">{p.Part_Desc || p.Mfg_Part_Num}</p>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">{p.Mfg_Part_Num}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.manufacturerName ?? 'Manufacturer unknown'}
                      {p.category.fine ? ` · ${p.category.fine}` : ''}
                    </p>
                    <div className="mt-3 grid grid-cols-3 divide-x divide-border rounded border border-border bg-muted/30 py-2 text-center">
                      <div>
                        <p className="font-mono text-sm font-semibold">{Math.round(p.completeness * 100)}%</p>
                        <p className="text-[10px] text-muted-foreground">Complete</p>
                      </div>
                      <div>
                        <p className="font-mono text-sm font-semibold">{Math.round(p.confidence * 100)}%</p>
                        <p className="text-[10px] text-muted-foreground">Confidence</p>
                      </div>
                      <div>
                        <p className="font-mono text-sm font-semibold text-primary">{p.iqScore}/100</p>
                        <p className="text-[10px] text-muted-foreground">Product IQ</p>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>

              {filtered.length === 0 && (
                <div className="flex flex-col items-center gap-2 py-16 text-center">
                  <Filter className="size-5 text-muted-foreground" />
                  <p className="text-sm font-medium">
                    {products.length === 0 ? 'No enriched products yet' : 'No matching products'}
                  </p>
                  <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                    {products.length === 0
                      ? 'Load the dataset and run a batch enrichment from the Product Intelligence page.'
                      : 'Try a different SKU, manufacturer, or category — or clear the status filter.'}
                  </p>
                  {products.length === 0 && (
                    <Button asChild size="sm" variant="outline" className="mt-2">
                      <Link href="/app/intelligence"><Database className="size-3.5" /> Open batch enrichment</Link>
                    </Button>
                  )}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`whitespace-nowrap rounded border px-2 py-1 text-[10px] ${STATUS_STYLES[status] ?? STATUS_STYLES.Invalid}`}>
      {status}
    </span>
  )
}
