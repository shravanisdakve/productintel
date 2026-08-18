'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Filter, Search, SlidersHorizontal } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const products = [
  ['SKF 6205-2RS1 Deep Groove Bearing', '6205-2RS1', 'SKF', 'Bearings', '96%', '95%', '94', 'Validated'],
  ['Siemens 1LE1001 IE3 Motor', '1LE1001-1AB23', 'Siemens', 'Electric Motors', '88%', '87%', '88', 'Needs review'],
  ['SICK IME18-08BPSZT0S Sensor', 'IME18-08BPSZT0S', 'SICK', 'Industrial Sensors', '79%', '79%', '76', 'Investigate'],
  ['Grundfos CR 10-4 Pump', 'CR10-4', 'Grundfos', 'Pumps', '91%', '84%', '82', 'Needs review'],
  ['Festo VZQA-40 Valve', 'VZQA-40-M5', 'Festo', 'Valves', '98%', '97%', '96', 'Validated'],
  ['SEW-Eurodrive R47 Gearbox', 'R47DRS80M4', 'SEW-Eurodrive', 'Gearboxes', '94%', '92%', '92', 'Validated'],
  ['ABB ACS580 Variable Frequency Drive', 'ACS580-01-07A6-4', 'ABB', 'Variable Frequency Drives', '90%', '91%', '89', 'Validated'],
]

export default function CatalogPage() {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => products.filter(p => p.join(' ').toLowerCase().includes(query.toLowerCase())), [query])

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

        <Card className="rounded-md border-border/80 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
            <CardTitle className="text-sm">
              All products <span className="ml-1 font-mono text-xs text-muted-foreground">1,284</span>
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
                  <tr key={p[1]} className="transition-colors hover:bg-muted/30">
                    <td className="px-5 py-3.5 font-medium">{p[0]}</td>
                    <td className="px-5 py-3.5 font-mono text-muted-foreground">{p[1]}</td>
                    <td className="px-5 py-3.5">{p[2]}</td>
                    <td className="px-5 py-3.5 text-muted-foreground">{p[3]}</td>
                    <td className="px-5 py-3.5 font-mono">{p[4]}</td>
                    <td className="px-5 py-3.5 font-mono">{p[5]}</td>
                    <td className="px-5 py-3.5 font-semibold">
                      {p[6]}
                      <span className="font-normal text-muted-foreground">/100</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`rounded border px-2 py-1 text-[10px] ${p[7] === 'Validated' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                        {p[7]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="flex flex-col items-center gap-2 py-16 text-center">
                <Filter className="size-5 text-muted-foreground" />
                <p className="text-sm font-medium">No matching products</p>
                <p className="text-xs text-muted-foreground">Try a different SKU, manufacturer, or category.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
