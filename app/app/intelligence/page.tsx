'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Check, ChevronRight, FileText, Info, Loader2, ShieldCheck, Sparkles, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { ProductAttribute } from '@/types/rag'

const attributes: ProductAttribute[] = [
  { name: 'Bore', value: '25', unit: 'mm', confidence: '98%', evidence: 'Bore diameter: 25 mm', page: '42', status: 'Verified' },
  { name: 'Outer Diameter', value: '52', unit: 'mm', confidence: '98%', evidence: 'Outside diameter: 52 mm', page: '42', status: 'Verified' },
  { name: 'Width', value: '15', unit: 'mm', confidence: '97%', evidence: 'Bearing width: 15 mm', page: '42', status: 'Verified' },
  { name: 'Seal', value: '2RS1', unit: '—', confidence: '96%', evidence: 'Sealing: 2RS1 contact seals', page: '43', status: 'Verified' },
  { name: 'Material', value: 'Steel', unit: '—', confidence: '91%', evidence: 'Material: bearing steel', page: '44', status: 'Review' },
  { name: 'Dynamic Load Rating', value: '14', unit: 'kN', confidence: '94%', evidence: 'Basic dynamic load rating: 14 kN', page: '45', status: 'Verified' },
  { name: 'Static Load Rating', value: '7.8', unit: 'kN', confidence: '93%', evidence: 'Basic static load rating: 7.8 kN', page: '45', status: 'Verified' },
]

const stages = [
  'Identifying product',
  'Extracting specifications',
  'Classifying product',
  'Retrieving relevant knowledge',
  'Enriching missing attributes',
  'Normalizing values',
  'Validating information',
  'Detecting conflicts',
  'Generating Product Intelligence Score',
]

export default function IntelligencePage() {
  const [processing, setProcessing] = useState(false)
  const [complete, setComplete] = useState(false)
  const [selected, setSelected] = useState<ProductAttribute | null>(null)
  const [fileName, setFileName] = useState('SKF_6205_datasheet.pdf')

  const generate = () => {
    setProcessing(true)
    setComplete(false)
    window.setTimeout(() => {
      setProcessing(false)
      setComplete(true)
    }, 2200)
  }

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto max-w-[1440px] space-y-6 px-5 py-6 lg:px-8">
        <header className="flex items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <Link href="/app" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-3.5" /> Dashboard
            </Link>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">Core workflow · limited input → trusted record</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Product Intelligence</h1>
            <p className="mt-1 text-sm text-muted-foreground">Turn fragmented industrial product data into commerce-ready intelligence.</p>
          </div>
          <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <ShieldCheck className="size-4 text-emerald-600" /> Evidence-first enrichment
          </span>
        </header>

        <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
          <IngestCard fileName={fileName} setFileName={setFileName} processing={processing} generate={generate} />
          <div className="space-y-5">
            {(processing || complete) && <Pipeline complete={complete} processing={processing} />}
            {complete ? <ResultCard onSelect={setSelected} /> : !processing && <EmptyResult />}
          </div>
        </div>
      </div>
      {selected && <EvidenceDrawer attribute={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

function IngestCard({
  fileName,
  setFileName,
  processing,
  generate,
}: {
  fileName: string
  setFileName: (s: string) => void
  processing: boolean
  generate: () => void
}) {
  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardHeader className="border-b border-border/70 px-5 py-4">
        <CardTitle className="text-sm">Ingest product data</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">Provide what you have. ProductIntel makes uncertainty visible.</p>
      </CardHeader>
      <CardContent className="space-y-4 px-5 py-5">
        <Field label="Product name" value="SKF 6205-2RS1 Deep Groove Ball Bearing" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="SKU / model" value="6205-2RS1" />
          <Field label="Manufacturer" value="SKF" />
        </div>
        <Field label="Description" value="Single-row deep groove ball bearing with contact seals for general industrial applications." textarea />
        <Field label="Manufacturer URL" value="https://demo-source.example/skf/6205-2rs1" />
        <div>
          <p className="mb-2 text-xs font-medium">Reference files</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-primary/40 bg-primary/[0.03] px-4 py-3 hover:bg-primary/[0.06]">
            <Upload className="size-4 text-primary" />
            <span className="flex-1">
              <span className="block text-xs font-medium">Add image or PDF datasheet</span>
              <span className="block text-[11px] text-muted-foreground">PDF, PNG, JPG · demo source supported</span>
            </span>
            <input type="file" className="hidden" accept=".pdf,image/*" onChange={e => setFileName(e.target.files?.[0]?.name || 'Reference file')} />
          </label>
          {fileName && (
            <div className="mt-2 flex items-center gap-2 rounded border border-border bg-muted/40 px-3 py-2 text-xs">
              <FileText className="size-3.5 text-primary" />
              <span className="flex-1 truncate">{fileName}</span>
              <button onClick={() => setFileName('')} aria-label="Remove file">
                <X className="size-3.5 text-muted-foreground" />
              </button>
            </div>
          )}
        </div>
        <Button className="w-full" size="lg" onClick={generate} disabled={processing}>
          <Sparkles className="size-4" />
          {processing ? 'Processing intelligence…' : 'Generate Product Intelligence'}
        </Button>
        <p className="text-center text-[11px] text-muted-foreground">Demo mode uses labeled source evidence. No external API key required.</p>
      </CardContent>
    </Card>
  )
}

function Field({ label, value, textarea = false }: { label: string; value: string; textarea?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium">{label}</span>
      {textarea ? (
        <textarea defaultValue={value} className="min-h-20 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/40 focus-visible:ring-2" />
      ) : (
        <Input defaultValue={value} />
      )}
    </label>
  )
}

function Pipeline({ complete, processing }: { complete: boolean; processing: boolean }) {
  return (
    <Card className="rounded-md border-primary/25 bg-primary/[0.025] shadow-none">
      <CardHeader className="border-b border-border/70 px-5 py-4">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </div>
          <div>
            <CardTitle className="text-sm">AI processing pipeline</CardTitle>
            <p className="text-xs text-muted-foreground">Structured enrichment with traceable decisions</p>
          </div>
          {complete && (
            <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
              <Check className="size-3.5" /> Complete
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-2 px-5 py-5 sm:grid-cols-2">
        {stages.map((stage, i) => (
          <div key={stage} className="flex items-center gap-2 rounded border border-border/70 bg-background px-3 py-2 text-xs">
            <span className={`flex size-5 items-center justify-center rounded-full text-[10px] font-semibold ${complete || i < 3 ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
              {complete || i < 3 ? <Check className="size-3" /> : i + 1}
            </span>
            <span className="flex-1">{stage}</span>
            {processing && i === 3 && <Loader2 className="size-3.5 animate-spin text-primary" />}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyResult() {
  return (
    <div className="flex min-h-[520px] flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/20 px-8 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
        <Sparkles className="size-6" />
      </div>
      <h2 className="text-lg font-semibold">Your intelligence record will appear here</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">Start with a SKU, product name, or datasheet. ProductIntel will extract, enrich, validate, and score the record.</p>
    </div>
  )
}

function ResultCard({ onSelect }: { onSelect: (a: ProductAttribute) => void }) {
  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardHeader className="border-b border-border/70 px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Commerce-ready product record</p>
            <CardTitle className="mt-2 text-lg">SKF 6205-2RS1 Deep Groove Ball Bearing</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">SKF · 6205-2RS1 · Bearings › Ball Bearings › Deep Groove Ball Bearings</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-3xl font-semibold text-primary">
              94<span className="text-sm text-muted-foreground">/100</span>
            </p>
            <p className="text-[10px] text-muted-foreground">Product IQ</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-0">
        <div className="grid grid-cols-3 gap-0 border-b border-border/70 bg-muted/30 px-5 py-3 text-xs">
          <div>
            <p className="text-muted-foreground">Completeness</p>
            <p className="mt-1 font-semibold">96%</p>
          </div>
          <div>
            <p className="text-muted-foreground">Confidence</p>
            <p className="mt-1 font-semibold">95%</p>
          </div>
          <div>
            <p className="text-muted-foreground">Source coverage</p>
            <p className="mt-1 font-semibold">92%</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Attribute</th>
                <th className="px-3 py-3 font-medium">Value</th>
                <th className="px-3 py-3 font-medium">Confidence</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {attributes.map(a => (
                <tr key={a.name} className="cursor-pointer transition-colors hover:bg-primary/[0.04]" onClick={() => onSelect(a)}>
                  <td className="px-5 py-3 font-medium">{a.name}</td>
                  <td className="px-3 py-3 font-mono">
                    {a.value} <span className="text-muted-foreground">{a.unit}</span>
                  </td>
                  <td className="px-3 py-3 font-mono">{a.confidence}</td>
                  <td className="px-3 py-3">
                    <span className={a.status === 'Verified' ? 'text-emerald-600' : 'text-amber-600'}>{a.status}</span>
                  </td>
                  <td className="px-3 py-3 text-primary">
                    <span className="inline-flex items-center gap-1">
                      View <ChevronRight className="size-3" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-2 px-5 py-3 text-[11px] text-muted-foreground">
          <Info className="size-3.5 text-primary" /> Click any attribute to inspect its demo source evidence and validation trail.
        </div>
      </CardContent>
    </Card>
  )
}

function EvidenceDrawer({ attribute, onClose }: { attribute: ProductAttribute; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50">
      <button className="absolute inset-0 cursor-default bg-foreground/20 backdrop-blur-[1px]" onClick={onClose} aria-label="Close evidence" />
      <aside className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-border bg-background p-6 shadow-lg animate-fade-in">
        <div className="flex items-start justify-between border-b border-border pb-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Evidence trace</p>
            <h2 className="mt-2 text-xl font-semibold">{attribute.name}</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="size-4" />
          </Button>
        </div>
        <div className="space-y-5 pt-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Value</p>
              <p className="mt-1 text-2xl font-semibold">
                {attribute.value} {attribute.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Confidence</p>
              <p className="mt-1 text-2xl font-semibold text-emerald-600">{attribute.confidence}</p>
            </div>
          </div>
          <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <Check className="size-4" /> {attribute.status}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-emerald-950">“{attribute.evidence}”</p>
          </div>
          <div className="space-y-3">
            <Detail label="Source" value="Demo Source · SKF technical datasheet" />
            <Detail label="Page" value={`Page ${attribute.page}`} />
            <Detail label="Source type" value="Technical Datasheet" />
            <Detail label="Normalized value" value={`${attribute.value} ${attribute.unit}`} />
          </div>
          <div className="border-t border-border pt-5">
            <p className="text-xs font-semibold">Why this matters</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">ProductIntel ties every important attribute to the evidence used for enrichment and validation. Demo sources are clearly labeled and should be replaced with verified manufacturer documents in production.</p>
          </div>
        </div>
      </aside>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border/60 pb-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}
