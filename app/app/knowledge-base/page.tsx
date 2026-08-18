'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, Database, FileText, Plus, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const docs = [
  ['SKF_6205_technical_datasheet.pdf', 'Technical datasheet', 'SKF 6205-2RS1, 6206-2RS1', 'Indexed', '18 Aug 2026'],
  ['Industrial_Bearings_Catalog_2026.pdf', 'Product catalog', '42 bearing products', 'Indexed', '17 Aug 2026'],
  ['Motor_Selection_Guide.pdf', 'Technical manual', 'Siemens 1LE, ABB M3BP', 'Processing', '18 Aug 2026'],
  ['Pump_Performance_Curves.pdf', 'Performance guide', 'Grundfos CR series', 'Indexed', '15 Aug 2026'],
]

export default function KnowledgePage() {
  const [uploaded, setUploaded] = useState(false)

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-6 lg:px-8">
        <header className="border-b border-border pb-5">
          <Link href="/app" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Dashboard
          </Link>
          <p className="font-mono text-[10px] uppercase tracking-widest text-primary">RAG evidence layer</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Knowledge Base</h1>
          <p className="mt-1 text-sm text-muted-foreground">Index datasheets and catalogs for structured enrichment, validation, and conflict resolution.</p>
        </header>

        <Card className="rounded-md border-border/80 shadow-none">
          <CardContent className="flex flex-col items-center justify-between gap-4 px-5 py-6 sm:flex-row">
            <div className="flex items-center gap-4">
              <div className="flex size-11 items-center justify-center rounded-md bg-primary/10 text-primary">
                <UploadCloud className="size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Add technical documents</p>
                <p className="mt-1 text-xs text-muted-foreground">Datasheets, catalogs, manuals · PDF up to 50 MB</p>
              </div>
            </div>
            <label className="cursor-pointer">
              <Button asChild size="sm">
                <span>
                  <Plus className="size-4" /> Upload documents
                  <input type="file" className="hidden" accept=".pdf" onChange={() => setUploaded(true)} />
                </span>
              </Button>
            </label>
          </CardContent>
          {uploaded && (
            <div className="mx-5 mb-5 flex items-center gap-2 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              <CheckCircle2 className="size-4" /> Demo upload queued for indexing. RAG will use it for evidence retrieval.
            </div>
          )}
        </Card>

        <Card className="rounded-md border-border/80 shadow-none">
          <CardHeader className="border-b border-border/70 px-5 py-4">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-primary" />
              <CardTitle className="text-sm">Indexed knowledge sources</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  {['Document name', 'Document type', 'Products referenced', 'Indexing status', 'Upload date'].map(h => (
                    <th key={h} className="px-5 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {docs.map(d => (
                  <tr key={d[0]} className="hover:bg-muted/30">
                    <td className="px-5 py-4 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <FileText className="size-4 text-primary" />
                        {d[0]}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">{d[1]}</td>
                    <td className="px-5 py-4">{d[2]}</td>
                    <td className="px-5 py-4">
                      <span className={d[3] === 'Indexed' ? 'inline-flex items-center gap-1 text-emerald-600' : 'text-amber-600'}>
                        {d[3] === 'Indexed' && <CheckCircle2 className="size-3.5" />}
                        {d[3]}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-muted-foreground">{d[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
