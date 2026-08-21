'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Database, Filter, Loader2, Search, SlidersHorizontal } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { EnrichedProduct } from '@/types/rag'
import { api } from '@/lib/client/api'

export default function CatalogPage() {
  const [products, setProducts] = useState<EnrichedProduct[] | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    api
      .products()
      .then(r => setProducts(r.products))
      .catch(() => setProducts([]))
  }, [])

  const filtered = useMemo(() => {
    if (!products) return []
    const q = query.toLowerCase()
    return products.filter(p =>
      [p.Part_Desc, p.Mfg_Part_Num, p.manufacturerName ?? '', p.brandName ?? '', p.category.fine ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [products, query])

  const avgIq =
    products && products.length > 0 ? Math.round(products.reduce((s, p) => s + p.iqScore, 0) / products.length) : null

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
          <Card className="rounded-md border-border/80 shadow-none">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
              <CardTitle className="text-sm">
                Enriched products <span className="ml-1 font-mono text-xs text-muted-foreground">{products.length.toLocaleString()}</span>
                {avgIq !== null && <span className="ml-3 font-mono text-xs text-muted-foreground">avg IQ {avgIq}/100</span>}
              </CardTitle>
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search product, SKU, manufacturer…" className="h-8 w-[260px] pl-8 text-xs" />
                </div>
                <Button variant="outline" size="sm">
                  <SlidersHorizontal className="size-3.5" /> Filters
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto px-0">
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
                  {filtered.map(p => (
                    <tr key={p.id} className="transition-colors hover:bg-muted/30">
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
                        <span className={`rounded border px-2 py-1 text-[10px] ${
                          p.status === 'Validated'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : p.status === 'Needs review'
                              ? 'border-amber-200 bg-amber-50 text-amber-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="flex flex-col items-center gap-2 py-16 text-center">
                  <Filter className="size-5 text-muted-foreground" />
                  <p className="text-sm font-medium">
                    {products.length === 0 ? 'No enriched products yet' : 'No matching products'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {products.length === 0
                      ? 'Load the dataset and run a batch enrichment from the Product Intelligence page.'
                      : 'Try a different SKU, manufacturer, or category.'}
                  </p>
                  {products.length === 0 && (
                    <Button asChild size="sm" variant="outline" className="mt-2">
                      <Link href="/app/intelligence"><Database className="size-3.5" /> Open batch enrichment</Link>
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
