'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, Check, ChevronDown, HelpCircle, Sparkles } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const rows = [
  ['Bore / shaft diameter', '25 mm', '25 mm', 'match'],
  ['Outer diameter', '52 mm', '52 mm', 'match'],
  ['Dynamic load rating', '14 kN', '15.6 kN', 'match'],
  ['Seal configuration', '2RS1', '2RS', 'diff'],
  ['Material', 'Steel', 'Steel', 'match'],
  ['Operating temperature', '−30 to 110 °C', 'Not found', 'missing'],
  ['Application', 'General industrial', 'High-speed machinery', 'diff'],
  ['Certification', 'ISO 9001 manufacturer', 'Not found', 'missing'],
]

export default function ComparisonPage() {
  const [ready] = useState(true)

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-6 lg:px-8">
        <header className="border-b border-border pb-5">
          <Link href="/app" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Dashboard
          </Link>
          <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Technical decision support</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Product Comparison</h1>
          <p className="mt-1 text-sm text-muted-foreground">Compare normalized specifications with evidence-backed compatibility signals.</p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <ProductSelect label="Product A" value="SKF 6205-2RS1 · 6205-2RS1" />
          <ProductSelect label="Product B" value="NSK 6205DDU · 6205DDU" />
        </div>

        {ready && (
          <>
            <Card className="rounded-md border-border/80 shadow-none">
              <CardHeader className="border-b border-border/70 px-5 py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-sm">Specification comparison</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">Normalized values from demo source evidence.</p>
                  </div>
                  <div className="flex gap-3 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Check className="size-3 text-emerald-600" /> Match
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="size-3 text-amber-600" /> Difference
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <HelpCircle className="size-3 text-slate-500" /> Missing
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto px-0">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-medium">Specification</th>
                      <th className="px-5 py-3 font-medium">SKF 6205-2RS1</th>
                      <th className="px-5 py-3 font-medium">NSK 6205DDU</th>
                      <th className="px-5 py-3 font-medium">Signal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {rows.map(r => (
                      <tr key={r[0]} className="hover:bg-muted/30">
                        <td className="px-5 py-3 font-medium">{r[0]}</td>
                        <td className="px-5 py-3 font-mono">{r[1]}</td>
                        <td className="px-5 py-3 font-mono">{r[2]}</td>
                        <td className="px-5 py-3">
                          {r[3] === 'match' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600">
                              <Check className="size-3.5" /> Matching
                            </span>
                          ) : r[3] === 'diff' ? (
                            <span className="inline-flex items-center gap-1 text-amber-600">
                              <AlertTriangle className="size-3.5" /> Different
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <HelpCircle className="size-3.5" /> Missing
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card className="rounded-md border-primary/25 bg-primary/[0.025] shadow-none">
              <CardContent className="flex gap-4 px-5 py-5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded bg-primary text-primary-foreground">
                  <Sparkles className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">AI Compatibility Summary</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Product B is highly compatible with Product A for core dimensions and load ratings. The seal configuration differs and the operating temperature is not established for Product B, so it should not be treated as a direct drop-in replacement without engineering review.
                  </p>
                  <p className="mt-3 text-xs font-medium text-primary">Supporting signals: 4 matching values · 2 differences · 2 missing values</p>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}

function ProductSelect({ label, value }: { label: string; value: string }) {
  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardContent className="px-4 py-4">
        <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
        <button className="flex w-full items-center justify-between rounded border border-input bg-background px-3 py-2 text-left text-sm hover:bg-muted/40">
          <span>{value}</span>
          <ChevronDown className="size-4 text-muted-foreground" />
        </button>
      </CardContent>
    </Card>
  )
}
