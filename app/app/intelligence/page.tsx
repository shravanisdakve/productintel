'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  CircleSlash,
  FileText,
  Flag,
  HelpCircle,
  Info,
  Loader2,
  Pencil,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { AttributeDecision, DatasetValidationReport, EnrichedProduct, ProductAttribute, StageResult } from '@/types/rag'
import { computeProductIq, productStatusFromIq } from '@/lib/enrich/iq'
import { api } from '@/lib/client/api'

const STAGE_NAMES = [
  'Identifying product',
  'Resolving manufacturer & brand',
  'Classifying product',
  'Retrieving evidence',
  'Extracting candidate attributes',
  'Normalizing values',
  'Detecting conflicts',
  'Validating attributes',
  'Calculating confidence',
  'Generating Product IQ',
  'Preparing commerce-ready record',
]

interface DatasetPreview {
  loaded: boolean
  count: number
  sourceName: string | null
  preview: { sku: string; desc: string }[]
}

export default function IntelligencePage() {
  const [dataset, setDataset] = useState<DatasetPreview | null>(null)
  const [sku, setSku] = useState('')
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ product: EnrichedProduct; stages: StageResult[] } | null>(null)
  const [selected, setSelected] = useState<{ sku: string; attribute: string } | null>(null)
  const [fileName, setFileName] = useState('')
  const [uploadingDoc, setUploadingDoc] = useState(false)
  // custom CSV dataset upload
  const [csvUploading, setCsvUploading] = useState(false)
  const [csvProgress, setCsvProgress] = useState(0)
  const [csvDrag, setCsvDrag] = useState(false)
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const [csvReport, setCsvReport] = useState<DatasetValidationReport | null>(null)
  const csvInputRef = useRef<HTMLInputElement | null>(null)

  // batch state
  const [batchLimit, setBatchLimit] = useState(10)
  const [batchRunId, setBatchRunId] = useState<string | null>(null)
  const [batchProgress, setBatchProgress] = useState<{ processed: number; total: number; succeeded: number; failed: number; status: string } | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Pre-fill the batch limit from the signed-in user's saved preference.
  useEffect(() => {
    api.sessionUser().then(r => {
      if (r.user?.prefs?.defaultBatchSize) setBatchLimit(r.user.prefs.defaultBatchSize)
    }).catch(() => {})
  }, [])

  const refreshDataset = useCallback(() => {
    fetch('/api/dataset', { cache: 'no-store' })
      .then(r => r.json())
      .then((d: DatasetPreview) => {
        setDataset(d)
        if (!sku && d.preview.length > 0) setSku(d.preview[0].sku)
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    refreshDataset()
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [refreshDataset])

  const loadDataset = async () => {
    setError(null)
    try {
      await api.loadBundledDataset()
      refreshDataset()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load dataset')
    }
  }

  /**
   * Phase 1 of CSV import: client-side pre-checks, then server validation.
   * Nothing is imported until the user reviews the report and confirms.
   */
  const handleCsvFile = async (file: File) => {
    setError(null)
    setCsvReport(null)
    setCsvFile(null)
    if (!/\.(csv|txt)$/i.test(file.name)) {
      setError('Please choose a .csv file')
      return
    }
    if (file.size === 0) {
      setError('That file is empty')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('CSV exceeds the 20 MB limit')
      return
    }
    setCsvUploading(true)
    setCsvProgress(0)
    try {
      const report = await api.validateDataset(file, pct => setCsvProgress(pct))
      setCsvFile(file)
      setCsvReport(report)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'CSV validation failed')
    } finally {
      setCsvUploading(false)
      setCsvProgress(0)
      if (csvInputRef.current) csvInputRef.current.value = ''
    }
  }

  /** Phase 2: user reviewed the report — commit the dataset. */
  const confirmCsvImport = async () => {
    if (!csvFile) return
    setError(null)
    setCsvUploading(true)
    setCsvProgress(0)
    try {
      await api.uploadDataset(csvFile, pct => setCsvProgress(pct))
      setSku('')
      setCsvFile(null)
      setCsvReport(null)
      refreshDataset()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'CSV import failed')
    } finally {
      setCsvUploading(false)
      setCsvProgress(0)
    }
  }

  const cancelCsvImport = () => {
    setCsvFile(null)
    setCsvReport(null)
  }

  const generate = async () => {
    if (!sku.trim()) {
      setError('Enter a part number first')
      return
    }
    setProcessing(true)
    setError(null)
    setResult(null)
    try {
      const res = await api.enrichSingle(sku.trim())
      setResult(res)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enrichment failed')
    } finally {
      setProcessing(false)
    }
  }

  const uploadReference = async (file: File) => {
    setUploadingDoc(true)
    setError(null)
    try {
      const res = await api.uploadDocument(file, 'Datasheet', sku.trim())
      setFileName(res.document.name)
      if (res.document.status === 'Failed') setError(`Document could not be processed: ${res.document.error}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setUploadingDoc(false)
    }
  }

  const startBatch = async () => {
    setError(null)
    try {
      const { runId, total } = await api.startBatch({ limit: batchLimit })
      setBatchRunId(runId)
      setBatchProgress({ processed: 0, total, succeeded: 0, failed: 0, status: 'running' })
      if (pollRef.current) clearInterval(pollRef.current)
      pollRef.current = setInterval(async () => {
        try {
          const s = await api.batchStatus(runId)
          setBatchProgress({ processed: s.processed, total: s.total, succeeded: s.succeeded, failed: s.failed, status: s.status })
          if (s.status !== 'running' && pollRef.current) {
            clearInterval(pollRef.current)
            pollRef.current = null
          }
        } catch {
          /* keep polling */
        }
      }, 700)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start batch')
    }
  }

  const workflowStep = !dataset?.loaded ? 0 : csvReport?.blockingError ? 1 : !(batchProgress && batchProgress.status !== 'running') ? 2 : 3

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
            <ShieldCheck className="size-4 text-success" /> Evidence-first enrichment
          </span>
        </header>

        <WorkflowStrip step={workflowStep} />

        {dataset && !dataset.loaded && (
          <Card className="rounded-md border-warning/35 bg-warning/10 shadow-none">
            <CardContent className="flex flex-col gap-3 px-5 py-4">
              <div className="flex items-center gap-3 text-xs text-warning">
                <Info className="size-4 shrink-0" />
                No dataset loaded. Upload your own input CSV or use the UniHack sample to enable enrichment.
              </div>
              <div
                role="button"
                tabIndex={0}
                aria-label="Upload CSV dataset"
                onClick={() => csvInputRef.current?.click()}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    csvInputRef.current?.click()
                  }
                }}
                onDragOver={e => {
                  e.preventDefault()
                  setCsvDrag(true)
                }}
                onDragLeave={() => setCsvDrag(false)}
                onDrop={e => {
                  e.preventDefault()
                  setCsvDrag(false)
                  const file = e.dataTransfer.files?.[0]
                  if (file) void handleCsvFile(file)
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed px-4 py-6 text-center transition-colors ${
                  csvDrag ? 'border-primary bg-primary/5' : 'border-warning/40 bg-input hover:bg-elevated'
                }`}
              >
                {csvUploading ? (
                  <>
                    <Loader2 className="size-5 animate-spin text-warning" />
                    <p className="text-xs font-medium text-warning">Uploading… {csvProgress}%</p>
                    <div className="mt-1 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-warning/20">
                      <div className="h-full rounded-full bg-warning transition-all" style={{ width: `${csvProgress}%` }} />
                    </div>
                  </>
                ) : (
                  <>
                    <Upload className="size-5 text-warning" />
                    <p className="text-xs font-medium text-warning">Drag &amp; drop your CSV here, or click to browse</p>
                    <p className="text-[11px] text-muted-foreground">
                      Flexible columns — part numbers, descriptions, brands &amp; manufacturers are recognized automatically · max 20 MB
                    </p>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => csvInputRef.current?.click()} disabled={csvUploading}>
                  <Upload className="mr-1 size-3.5" /> Upload CSV
                </Button>
                <Button size="sm" onClick={loadDataset} disabled={csvUploading}>
                  <Database className="mr-1 size-3.5" /> Use UniHack Sample Dataset
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {dataset?.loaded && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Dataset ready · <span className="font-medium text-foreground">{dataset.count.toLocaleString()}</span> products from{' '}
              <span className="font-mono">{dataset.sourceName}</span>
            </p>
            <Button size="sm" variant="outline" onClick={() => csvInputRef.current?.click()} disabled={csvUploading}>
              {csvUploading ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Upload className="mr-1 size-3.5" />} Upload different CSV
            </Button>
          </div>
        )}

        <input
          ref={csvInputRef}
          type="file"
          accept=".csv,.txt,text/csv"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0]
            if (file) void handleCsvFile(file)
          }}
        />

        {csvUploading && dataset?.loaded && (
          <p className="text-xs text-muted-foreground">Uploading… {csvProgress}%</p>
        )}

        {csvReport && (
          <CsvReportCard
            report={csvReport}
            importing={csvUploading}
            progress={csvProgress}
            onImport={confirmCsvImport}
            onCancel={cancelCsvImport}
          />
        )}

        {error && (
          <Card className="rounded-md border-destructive/35 bg-destructive/10 shadow-none">
            <CardContent className="flex items-center gap-2 px-5 py-3 text-xs text-destructive">
              <AlertTriangle className="size-4 shrink-0" /> {error}
            </CardContent>
          </Card>
        )}

        <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
          <IngestCard
            sku={sku}
            setSku={setSku}
            suggestions={dataset?.preview ?? []}
            fileName={fileName}
            uploading={uploadingDoc}
            onFile={uploadReference}
            onClearFile={() => setFileName('')}
            processing={processing}
            generate={generate}
          />
          <div className="space-y-5">
            {(processing || result) && (
              <Pipeline processing={processing} stages={result?.stages ?? null} />
            )}
            {result ? (
              <ResultCard
                product={result.product}
                onSelect={a => setSelected({ sku: result.product.Mfg_Part_Num, attribute: a.attribute })}
                onReenrich={() => {
                  setSku(result.product.Mfg_Part_Num)
                  void generate()
                }}
              />
            ) : (
              !processing && <EmptyResult />
            )}
          </div>
        </div>

        <BatchCard
          limit={batchLimit}
          setLimit={setBatchLimit}
          runId={batchRunId}
          progress={batchProgress}
          onStart={startBatch}
        />

        {batchProgress && batchProgress.status !== 'running' && <ExportGate />}

        <div className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
          <Database className="size-3.5" /> Every populated value traces to extracted evidence. Unsupported specifications remain Unknown — never invented.
        </div>
      </div>
      {selected && result && (
        <EvidenceInspector
          attribute={result.product.attributes.find(a => a.attribute === selected.attribute) ?? null}
          sku={selected.sku}
          onClose={() => setSelected(null)}
          onChanged={(action, value) => {
            setResult(prev =>
              prev ? { ...prev, product: applyDecisionLocally(prev.product, selected.attribute, action, value) } : prev,
            )
          }}
        />
      )}
    </div>
  )
}

function Database({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  )
}

/** UPLOAD → VALIDATE → ENRICH → REVIEW → EXPORT — mirrors real app state. */
function WorkflowStrip({ step }: { step: number }) {
  const steps = ['Upload', 'Validate', 'Enrich', 'Review', 'Export']
  return (
    <div className="flex items-center gap-1 overflow-x-auto rounded-md border border-border bg-background px-3 py-2">
      {steps.map((label, i) => (
        <span key={label} className="flex items-center gap-1 whitespace-nowrap">
          {i > 0 && <ChevronRight className="size-3 shrink-0 text-border" />}
          <span
            className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
              i === step ? 'bg-primary/10 text-primary' : i < step ? 'text-success' : 'text-muted-foreground/60'
            }`}
          >
            {i < step ? <Check className="size-3" /> : <span className="font-mono">{i + 1}</span>}
            {label}
          </span>
        </span>
      ))}
    </div>
  )
}

/**
 * Mirror of src/lib/enrich/decisions.ts apply rules for the ephemeral
 * single-product result (server-side decisions apply to persisted runs).
 * Uses the SAME deterministic IQ implementation for identical math.
 */
function applyDecisionLocally(
  product: EnrichedProduct,
  attributeName: string,
  action: 'accept' | 'edit' | 'unknown' | 'flag',
  value?: string,
): EnrichedProduct {
  const at = new Date().toISOString()
  const attributes = product.attributes.map(a => {
    if (a.attribute !== attributeName) return a
    switch (action) {
      case 'accept':
        return { ...a, decision: { action: 'accepted', at } satisfies AttributeDecision }
      case 'flag':
        return { ...a, decision: { action: 'flagged', at } satisfies AttributeDecision }
      case 'edit':
        return { ...a, value: value ?? a.value, decision: { action: 'edited', value, at } satisfies AttributeDecision }
      case 'unknown':
        return {
          ...a,
          value: null,
          unit: null,
          confidence: 0,
          status: 'Unknown' as const,
          evidenceSnippet: null,
          page: null,
          relevanceScore: null,
          competingEvidence: undefined,
          decision: { action: 'unknown', ...(a.value ? { value: a.value } : {}), at } satisfies AttributeDecision,
        }
      default:
        return a
    }
  })
  const iq = computeProductIq(attributes, { probedCount: product.probedCount ?? attributes.length })
  return {
    ...product,
    attributes,
    iqScore: iq.iqScore,
    completeness: iq.completeness,
    confidence: iq.confidence,
    sourceCoverage: iq.sourceCoverage,
    validation: iq.validation,
    status: productStatusFromIq(iq),
  }
}

function ReportRow({ ok, warn, children }: { ok?: boolean; warn?: boolean; children: React.ReactNode }) {
  const Icon = ok ? Check : warn ? AlertTriangle : X
  return (
    <li className="flex items-start gap-2">
      <Icon className={`mt-0.5 size-3.5 shrink-0 ${ok ? 'text-success' : warn ? 'text-warning' : 'text-destructive'}`} />
      <span className="text-xs">{children}</span>
    </li>
  )
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

function CsvReportCard({
  report,
  importing,
  progress,
  onImport,
  onCancel,
}: {
  report: DatasetValidationReport
  importing: boolean
  progress: number
  onImport: () => void
  onCancel: () => void
}) {
  const r = report
  const blocked = r.blockingError !== null
  return (
    <Card className="rounded-md border-primary/25 shadow-none">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <FileText className="size-4 text-primary" /> Validation report — <span className="font-mono">{r.fileName}</span>
          <span className="font-normal text-muted-foreground">({formatBytes(r.fileSizeBytes)})</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul className="space-y-1.5">
          {blocked ? (
            <ReportRow>{r.blockingError}</ReportRow>
          ) : (
            <>
              <ReportRow ok>{r.detectedRows.toLocaleString()} row{r.detectedRows === 1 ? '' : 's'} detected</ReportRow>
              <ReportRow ok>{r.columnCount} column{r.columnCount === 1 ? '' : 's'} detected · schema mapped automatically</ReportRow>
              {r.mappings.length > 0 && (
                <ReportRow ok>
                  Recognized:{' '}
                  <span className="text-muted-foreground">
                    {r.mappings.map(m => `${m.label} ← ${m.column}`).join(' · ')}
                  </span>
                </ReportRow>
              )}
              {r.missingCoreFields.length > 0 && (
                <ReportRow warn>
                  Not found in this file: <span className="text-muted-foreground">{r.missingCoreFields.join(', ')} — related fields degrade gracefully (Unknown / blank), nothing is invented</span>
                </ReportRow>
              )}
              {r.malformedRows > 0 ? (
                <ReportRow warn>{r.malformedRows} malformed row{r.malformedRows === 1 ? '' : 's'} (unexpected column count)</ReportRow>
              ) : (
                <ReportRow ok>All rows well-formed</ReportRow>
              )}
              {r.emptySkuRows > 0 && (
                <ReportRow warn>{r.emptySkuRows} row{r.emptySkuRows === 1 ? '' : 's'} with blank part numbers — preserved (row-for-row contract)</ReportRow>
              )}
              {r.exactDuplicateRows > 0 && <ReportRow warn>{r.exactDuplicateRows} exact duplicate row{r.exactDuplicateRows === 1 ? '' : 's'}</ReportRow>}
              {r.duplicatePartNumberCount > 0 ? (
                <>
                  <ReportRow warn>
                    {r.duplicatePartNumberCount} duplicate part number{r.duplicatePartNumberCount === 1 ? '' : 's'}
                    {r.duplicatePartNumbers.length > 0 && (
                      <span className="text-muted-foreground"> — e.g. {r.duplicatePartNumbers.slice(0, 3).map(d => `${d.sku} ×${d.occurrences}`).join(', ')}</span>
                    )}
                  </ReportRow>
                  <ReportRow ok>Duplicates preserved independently (one output row per input row)</ReportRow>
                </>
              ) : (
                <ReportRow ok>All part numbers unique</ReportRow>
              )}
              {r.blankRowsSkipped > 0 && <ReportRow warn>{r.blankRowsSkipped} blank line{r.blankRowsSkipped === 1 ? '' : 's'} skipped</ReportRow>}
              {r.unmappedColumns.length > 0 && (
                <ReportRow warn>
                  Extra column{r.unmappedColumns.length === 1 ? '' : 's'} kept as passthrough (not enriched): <span className="text-muted-foreground">{r.unmappedColumns.join(', ')}</span>
                </ReportRow>
              )}
            </>
          )}
        </ul>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button size="sm" onClick={onImport} disabled={blocked || importing}>
            {importing ? (
              <>
                <Loader2 className="mr-1 size-3.5 animate-spin" /> Importing… {progress}%
              </>
            ) : (
              <>Import dataset</>
            )}
          </Button>
          <Button size="sm" variant="outline" onClick={onCancel} disabled={importing}>
            Choose a different file
          </Button>
          {!blocked && !importing && (
            <span className="text-[11px] text-muted-foreground">Review the checks above, then import to activate this dataset.</span>
          )}
        </div>
        {importing && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function IngestCard({
  sku,
  setSku,
  suggestions,
  fileName,
  uploading,
  onFile,
  onClearFile,
  processing,
  generate,
}: {
  sku: string
  setSku: (s: string) => void
  suggestions: { sku: string; desc: string }[]
  fileName: string
  uploading: boolean
  onFile: (f: File) => void
  onClearFile: () => void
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
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">SKU / part number</span>
          <Input id="enrich-sku" name="sku" value={sku} onChange={e => setSku(e.target.value)} placeholder="Mfg_Part_Num from dataset…" list="sku-suggestions" />
          <datalist id="sku-suggestions">
            {suggestions.slice(0, 50).map(s => (
              <option key={s.sku} value={s.sku}>{s.desc}</option>
            ))}
          </datalist>
        </label>
        {suggestions.find(s => s.sku === sku)?.desc && (
          <p className="-mt-2 truncate rounded bg-muted/40 px-3 py-2 font-mono text-[11px] text-muted-foreground">{suggestions.find(s => s.sku === sku)!.desc}</p>
        )}
        <div>
          <p className="mb-2 text-xs font-medium">Reference files</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-primary/40 bg-primary/[0.03] px-4 py-3 hover:bg-primary/[0.06]">
            <Upload className="size-4 text-primary" />
            <span className="flex-1">
              <span className="block text-xs font-medium">{uploading ? 'Ingesting…' : 'Add a datasheet for this SKU'}</span>
              <span className="block text-[11px] text-muted-foreground">PDF or CSV · page-aware extraction · linked to the SKU above</span>
            </span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.csv"
              disabled={uploading || !sku.trim()}
              onChange={e => {
                const f = e.target.files?.[0]
                if (f) onFile(f)
                e.currentTarget.value = ''
              }}
            />
          </label>
          {fileName && (
            <div className="mt-2 flex items-center gap-2 rounded border border-border bg-muted/40 px-3 py-2 text-xs">
              <FileText className="size-3.5 text-primary" />
              <span className="flex-1 truncate">Indexed · {fileName}</span>
              <button onClick={onClearFile} aria-label="Dismiss">
                <X className="size-3.5 text-muted-foreground" />
              </button>
            </div>
          )}
        </div>
        <Button className="w-full" size="lg" onClick={generate} disabled={processing || !sku.trim()}>
          {processing ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {processing ? 'Running enrichment pipeline…' : 'Generate Product Intelligence'}
        </Button>
        <p className="text-center text-[11px] text-muted-foreground">Values are extracted only from your sources. No evidence → Unknown.</p>
      </CardContent>
    </Card>
  )
}

function Pipeline({ processing, stages }: { processing: boolean; stages: StageResult[] | null }) {
  const byName = new Map<string, StageResult>((stages ?? []).map(s => [s.name as string, s]))
  return (
    <Card className="rounded-md border-primary/25 bg-primary/[0.025] shadow-none">
      <CardHeader className="border-b border-border/70 px-5 py-4">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </div>
          <div>
            <CardTitle className="text-sm">Enrichment pipeline</CardTitle>
            <p className="text-xs text-muted-foreground">Deterministic extraction with traceable evidence</p>
          </div>
          {!processing && stages && (
            <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-success">
              <Check className="size-3.5" /> Complete
            </span>
          )}
          {processing && (
            <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary">
              <Loader2 className="size-3.5 animate-spin" /> Running
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-2 px-5 py-5 sm:grid-cols-2 xl:grid-cols-3">
        {STAGE_NAMES.map((name, i) => {
          const stage = byName.get(name)
          const done = stage?.status === 'done'
          const skipped = stage?.status === 'skipped'
          const warning = stage?.status === 'warning'
          const failed = stage?.status === 'failed'
          return (
            <div
              key={name}
              className={`flex items-start gap-2 rounded border px-3 py-2 text-xs ${
                failed ? 'border-destructive/35 bg-destructive/10' : warning ? 'border-warning/35 bg-warning/10' : 'border-border/70 bg-background'
              }`}
            >
              <span
                className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                  done ? 'bg-success/10 text-success'
                  : warning ? 'bg-warning/10 text-warning'
                  : failed ? 'bg-destructive/10 text-destructive'
                  : skipped ? 'bg-muted text-muted-foreground'
                  : 'bg-muted text-muted-foreground'
                }`}
              >
                {done ? <Check className="size-3" />
                : warning ? <AlertTriangle className="size-3" />
                : failed ? <X className="size-3" />
                : skipped ? <CircleSlash className="size-3" />
                : i + 1}
              </span>
              <span className="flex-1">
                <span className="block leading-snug">{name}</span>
                {stage && <span className="mt-0.5 block text-[10px] leading-snug text-muted-foreground">{stage.detail}</span>}
              </span>
            </div>
          )
        })}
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
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">Start with a part number from the dataset. ProductIntel extracts, normalizes, validates, and scores the record — with evidence.</p>
    </div>
  )
}

const STATUS_STYLES: Record<string, string> = {
  Verified: 'text-success',
  Inferred: 'text-primary',
  'Needs Review': 'text-warning',
  Conflicting: 'text-destructive',
  Unknown: 'text-muted-foreground',
}

/** Display label: input-derived values are "Inferred", not authoritative. */
function statusLabel(a: Pick<ProductAttribute, 'status' | 'origin'>): string {
  if (a.status === 'Needs Review' && a.origin === 'input') return 'Inferred'
  return a.status
}

function ResultCard({
  product,
  onSelect,
  onReenrich,
}: {
  product: EnrichedProduct
  onSelect: (a: ProductAttribute) => void
  onReenrich: () => void
}) {
  const [showIqMath, setShowIqMath] = useState(false)
  const valued = product.attributes.filter(a => a.value !== null)
  const unknownCount = product.attributes.filter(a => a.status === 'Unknown').length

  const factors = [
    { name: 'Completeness', weight: 35, value: Math.round(product.completeness * 100), note: `${valued.length} of ${product.probedCount ?? valued.length} probed specs have evidence-backed values` },
    { name: 'Confidence', weight: 30, value: Math.round(product.confidence * 100), note: 'mean per-attribute confidence; documents outrank the input record' },
    { name: 'Evidence coverage', weight: 20, value: Math.round(product.sourceCoverage * 100), note: `${valued.filter(a => a.origin === 'document').length} attribute(s) backed by uploaded documents` },
    { name: 'Validation', weight: 15, value: Math.round((product.validation ?? 1) * 100), note: `penalizes conflicts and low-confidence attributes` },
  ]

  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardHeader className="border-b border-border/70 px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Commerce-ready product record</p>
            <CardTitle className="mt-2 text-lg">{product.Part_Desc || product.Mfg_Part_Num}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {product.manufacturerName ?? 'Manufacturer unknown'} · {product.Mfg_Part_Num}
              {product.category.classpath ? ` · ${product.category.classpath}` : ''}
            </p>
            <button
              onClick={onReenrich}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              <Sparkles className="size-3" /> Re-enrich this SKU (picks up newly indexed documents)
            </button>
          </div>
          <div className="text-right">
            <button
              onClick={() => setShowIqMath(v => !v)}
              className="group flex items-center gap-1 text-[10px] text-muted-foreground hover:text-primary"
              aria-expanded={showIqMath}
            >
              <HelpCircle className="size-3 group-hover:text-primary" /> How is this calculated?
            </button>
            <p className="mt-1 font-mono text-3xl font-semibold text-primary">
              {product.iqScore}
              <span className="text-sm text-muted-foreground">/100</span>
            </p>
            <p className="text-[10px] text-muted-foreground">Product IQ</p>
          </div>
        </div>
        {showIqMath && (
          <div className="mt-4 rounded-md border border-border bg-muted/30 px-4 py-3">
            <p className="text-[11px] font-semibold">Deterministic formula — same inputs always produce the same score</p>
            <p className="mt-1 font-mono text-[10px] text-muted-foreground">IQ = 100 × (0.35·completeness + 0.30·confidence + 0.20·coverage + 0.15·validation)</p>
            <ul className="mt-3 space-y-2">
              {factors.map(f => (
                <li key={f.name} className="text-[11px]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{f.name} <span className="text-muted-foreground">×{f.weight}%</span></span>
                    <span className="font-mono">{f.value}%</span>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-border">
                    <div className={`h-full rounded-full ${f.value >= 60 ? 'bg-success' : f.value > 0 ? 'bg-warning' : 'bg-destructive'}`} style={{ width: `${f.value}%` }} />
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{f.note}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardHeader>
      <CardContent className="px-0">
        <div className="grid grid-cols-3 gap-0 border-b border-border/70 bg-muted/30 px-5 py-3 text-xs">
          <div>
            <p className="text-muted-foreground">Completeness</p>
            <p className="mt-1 font-semibold">{Math.round(product.completeness * 100)}%</p>
          </div>
          <div>
            <p className="text-muted-foreground">Confidence</p>
            <p className="mt-1 font-semibold">{Math.round(product.confidence * 100)}%</p>
          </div>
          <div>
            <p className="text-muted-foreground">Source coverage</p>
            <p className="mt-1 font-semibold">{Math.round(product.sourceCoverage * 100)}%</p>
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
              {valued.map(a => (
                <tr key={a.attribute} className="cursor-pointer transition-colors hover:bg-primary/[0.04]" onClick={() => onSelect(a)}>
                  <td className="px-5 py-3 font-medium">
                    {a.attribute}
                    {a.decision && (
                      <span className="ml-2 rounded border border-primary/35 bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium capitalize text-primary">
                        {a.decision.action}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono">
                    {a.value} <span className="text-muted-foreground">{a.unit}</span>
                  </td>
                  <td className="px-3 py-3 font-mono">{Math.round(a.confidence * 100)}%</td>
                  <td className="px-3 py-3">
                    <span className={STATUS_STYLES[statusLabel(a)]}>{statusLabel(a)}</span>
                  </td>
                  <td className="px-3 py-3 text-primary">
                    <span className="inline-flex items-center gap-1">
                      View <ChevronRight className="size-3" />
                    </span>
                  </td>
                </tr>
              ))}
              {valued.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-muted-foreground">
                    No specification evidence found for this record. Values stay empty rather than invented.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><Info className="size-3.5 text-primary" /></span>
          <span><span className="font-medium text-success">Verified</span> = document-backed</span>
          <span><span className="font-medium text-primary">Inferred</span> = derived from the input record</span>
          <span><span className="font-medium text-destructive">Conflicting</span> = sources disagree</span>
          <span><span className="font-medium">Unknown</span> = no evidence found</span>
          {unknownCount > 0 && <span>· {unknownCount} probed spec(s) returned nothing and stay empty — never invented.</span>}
        </div>
      </CardContent>
    </Card>
  )
}

interface ExportCheck {
  id: string
  label: string
  detail: string
  ok: boolean
}

function ExportGate() {
  const [report, setReport] = useState<{ pass: boolean; checks: ExportCheck[]; stats: { inputRows: number; outputRows: number; contractColumns: number; filledCells: number; emptyCells: number } } | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [batchRunId, setBatchRunId] = useState<string | null>(null)
  const [batchProgress, setBatchProgress] = useState<{ processed: number; total: number; status: string } | null>(null)

  const runValidation = async () => {
    setChecking(true)
    setError(null)
    try {
      const res = await fetch('/api/export/validate')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Validation failed')
      setReport(data)
      toast[data.pass ? 'success' : 'error'](data.pass ? 'Export validated — safe to download' : 'Export validation failed — fix the issues below')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Validation failed')
    } finally {
      setChecking(false)
    }
  }

  // Partial catalog? Enrich the WHOLE dataset right here, then re-validate.
  const partial = report && !report.pass && report.stats.outputRows < report.stats.inputRows
  const runFullBatch = async () => {
    setError(null)
    try {
      const { runId, total } = await api.startBatch({})
      setBatchRunId(runId)
      setBatchProgress({ processed: 0, total, status: 'running' })
      const poll = setInterval(async () => {
        try {
          const s = await api.batchStatus(runId)
          setBatchProgress({ processed: s.processed, total: s.total, status: s.status })
          if (s.status !== 'running') {
            clearInterval(poll)
            setBatchRunId(null)
            if (s.status === 'completed') {
              toast.success(`Catalog complete — ${s.succeeded.toLocaleString()} row(s) enriched`)
              void runValidation()
            } else {
              toast.error('Batch finished with failures — validate again for details')
            }
          }
        } catch {
          clearInterval(poll)
          setBatchRunId(null)
        }
      }, 1500)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not start batch')
    }
  }

  const pct = batchProgress && batchProgress.total > 0 ? Math.round((batchProgress.processed / batchProgress.total) * 100) : 0

  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
        <div>
          <CardTitle className="text-sm">Export validation gate</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            The output is checked against the input dataset before download — alignment, verbatim identifiers, honest blanks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={runValidation} disabled={checking}>
            {checking ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
            Validate output
          </Button>
          {report?.pass && (
            <Button size="sm" asChild>
              <a href={`/api/export?download=1`}>
                <FileText className="size-3.5" /> Download CSV
              </a>
            </Button>
          )}
        </div>
      </CardHeader>
      {(error || report || batchProgress) && (
        <CardContent className="space-y-2 px-5 py-4">
          {error && (
            <p className="rounded border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>
          )}
          {partial && !batchRunId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-warning/40 bg-warning/10 px-4 py-3">
              <p className="text-xs text-warning">
                Only {report!.stats.outputRows} of {report!.stats.inputRows.toLocaleString()} dataset rows are enriched so far. Complete the catalog to unlock export.
              </p>
              <Button size="sm" onClick={runFullBatch}>
                <Sparkles className="size-3.5" /> Run full batch ({report!.stats.inputRows.toLocaleString()} rows)
              </Button>
            </div>
          )}
          {batchProgress && (
            <div className="space-y-1.5 rounded border border-primary/35 bg-primary/10 px-4 py-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-primary">
                  <Loader2 className="size-3.5 animate-spin" /> Run {batchRunId?.slice(0, 8)} · {batchProgress.status}
                </span>
                <span className="font-mono text-muted-foreground">{batchProgress.processed}/{batchProgress.total}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
          {report && (
            <>
              {report.checks.map(c => (
                <div key={c.id} className={`flex items-start gap-2 rounded border px-3 py-2 text-xs ${c.ok ? 'border-success/35 bg-success/10' : 'border-destructive/35 bg-destructive/10'}`}>
                  {c.ok ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" /> : <X className="mt-0.5 size-3.5 shrink-0 text-destructive" />}
                  <span>
                    <span className="font-medium">{c.label}</span>
                    <span className="block text-[11px] text-muted-foreground">{c.detail}</span>
                  </span>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground">
                {report.stats.contractColumns} contract columns · {report.stats.filledCells.toLocaleString()} populated cells · {report.stats.emptyCells.toLocaleString()} honestly empty · {report.stats.outputRows}/{report.stats.inputRows} rows aligned
              </p>
            </>
          )}
        </CardContent>
      )}
    </Card>
  )
}

function BatchCard({
  limit,
  setLimit,
  runId,
  progress,
  onStart,
}: {
  limit: number
  setLimit: (n: number) => void
  runId: string | null
  progress: { processed: number; total: number; succeeded: number; failed: number; status: string } | null
  onStart: () => void
}) {
  const pct = progress && progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0
  return (
    <Card className="rounded-md border-border/80 shadow-none">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
        <div>
          <CardTitle className="text-sm">Batch enrichment</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">Process dataset rows through the full pipeline with checkpointed progress.</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            id="batch-size"
            name="batchSize"
            type="number"
            min={1}
            value={limit}
            onChange={e => setLimit(Math.max(1, Number(e.target.value) || 1))}
            className="h-8 w-24 text-xs"
            aria-label="Batch size"
          />
          <Button size="sm" onClick={onStart} disabled={!!progress && progress.status === 'running'}>
            {progress?.status === 'running' ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
            Run batch
          </Button>
          {progress && progress.status !== 'running' && (
            <span className="text-[11px] text-muted-foreground">Validate below to unlock export</span>
          )}
        </div>
      </CardHeader>
      {progress && (
        <CardContent className="space-y-3 px-5 py-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">
              Run <span className="font-mono">{runId?.slice(0, 8)}</span> · {progress.status}
            </span>
            <span className="font-mono text-muted-foreground">
              {progress.processed}/{progress.total} · {progress.succeeded} ok · {progress.failed} failed
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </div>
        </CardContent>
      )}
    </Card>
  )
}

function EvidenceInspector({
  attribute,
  sku,
  onClose,
  onChanged,
}: {
  attribute: ProductAttribute | null
  sku: string
  onClose: () => void
  onChanged: (action: 'accept' | 'edit' | 'unknown' | 'flag', value?: string) => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState('')

  if (!attribute) return null

  const conflicting = attribute.status === 'Conflicting' ? attribute.competingEvidence ?? [] : []

  const decide = async (action: 'accept' | 'edit' | 'unknown' | 'flag', value?: string) => {
    setBusy(action)
    try {
      await api.decideAttribute(sku, attribute.attribute, action, value)
      onChanged(action, value)
      toast.success(
        action === 'accept' ? `Accepted ${attribute.attribute} — decision recorded`
        : action === 'edit' ? `${attribute.attribute} updated to “${value}”`
        : action === 'unknown' ? `${attribute.attribute} marked Unknown — the previous value is preserved in the audit trail`
        : `${attribute.attribute} flagged — sent to the Validation Queue`,
      )
      setEditing(false)
      setEditValue('')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not record decision')
    } finally {
      setBusy(null)
    }
  }

  const checks = [
    { ok: attribute.evidenceSnippet != null, text: attribute.evidenceSnippet ? 'Evidence extracted and associated with this record' : 'No supporting evidence found' },
    { ok: attribute.page != null, text: attribute.page != null ? `Source page referenced (page ${attribute.page})` : 'No document page reference (input-derived)' },
    { ok: attribute.unit != null, text: attribute.unit ? `Unit recognized and captured (${attribute.unit})` : 'Value carries no unit' },
    { ok: true, text: sku ? `Associated with ${sku}` : 'Unassociated record' },
  ]

  return (
    <div className="fixed inset-0 z-50">
      <button className="absolute inset-0 cursor-default bg-foreground/20 backdrop-blur-[1px]" onClick={onClose} aria-label="Close evidence" />
      <aside className="absolute inset-y-0 right-0 flex w-full flex-col overflow-y-auto border-l border-border bg-background shadow-lg animate-fade-in sm:max-w-md">
        <div className="flex items-start justify-between border-b border-border px-6 pb-5 pt-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-primary">Evidence inspector</p>
            <h2 className="mt-2 text-xl font-semibold">{attribute.attribute}</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="size-4" />
          </Button>
        </div>
        <div className="flex-1 space-y-5 px-6 py-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Value</p>
              <p className="mt-1 text-2xl font-semibold">
                {attribute.value ?? <span className="text-base text-muted-foreground">Not found</span>} {attribute.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Confidence</p>
              <p className={`mt-1 text-2xl font-semibold ${attribute.value ? STATUS_STYLES[statusLabel(attribute)] : 'text-muted-foreground'}`}>
                {attribute.value ? `${Math.round(attribute.confidence * 100)}%` : '—'}
              </p>
              {attribute.value && (
                <p className={`text-[11px] font-medium ${STATUS_STYLES[statusLabel(attribute)]}`}>{statusLabel(attribute)}</p>
              )}
            </div>
          </div>

          {attribute.decision && (
            <div className="rounded-md border border-primary/35 bg-primary/10 px-4 py-3 text-xs text-primary">
              <span className="font-semibold capitalize">Human reviewed · {attribute.decision.action}</span>
              {attribute.decision.value && <> — now “{attribute.decision.value}”</>}
              {attribute.decision.action === 'unknown' && attribute.decision.value && <> (previous value “{attribute.decision.value}” preserved)</>}
              {' '}· {new Date(attribute.decision.at).toLocaleString()}
            </div>
          )}

          {attribute.evidenceSnippet ? (
            <div className={`rounded-md border p-4 ${attribute.status === 'Verified' ? 'border-success/35 bg-success/10' : 'border-warning/35 bg-warning/10'}`}>
              <div className={`flex items-center gap-2 text-xs font-semibold ${attribute.status === 'Verified' ? 'text-success' : 'text-warning'}`}>
                <ShieldCheck className="size-4" /> {statusLabel(attribute)}
                {attribute.origin === 'input' && ' · derived from input record'}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-foreground/90">&ldquo;{attribute.evidenceSnippet}&rdquo;</p>
            </div>
          ) : (
            <div className="rounded-md border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
              No supporting evidence found. The value is intentionally left empty — ProductIntel does not invent specifications.
            </div>
          )}

          {conflicting.length >= 2 && (
            <div className="rounded-md border border-destructive/35 bg-destructive/10 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
                <AlertTriangle className="size-4" /> Conflicting sources preserved
              </div>
              <ul className="mt-3 space-y-2 text-xs text-foreground/90">
                {conflicting.map((e, i) => (
                  <li key={i} className="rounded border border-destructive/30 bg-background px-3 py-2">
                    <span className="font-mono font-semibold">{e.extractedValue}{e.extractedUnit ? ` ${e.extractedUnit}` : ''}</span>
                    {' '}— {e.sourceName}
                    {e.page != null && ` · page ${e.page}`}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            <Detail label="Source type" value={attribute.origin === 'input' ? 'Input Dataset' : 'Manufacturer Datasheet'} />
            <Detail label="Source field" value={attribute.origin === 'input' ? 'Part_Desc · input record' : attribute.sourceDocument ?? '—'} />
            <Detail label="Source document" value={attribute.origin === 'document' ? attribute.sourceDocument ?? '—' : '—'} />
            <Detail label="Page" value={attribute.page != null ? `Page ${attribute.page}` : '—'} />
            <Detail label="Normalization" value={attribute.unit ? 'unit canonicalized during extraction' : 'verbatim value'} />
            <Detail label="Retrieval relevance" value={attribute.relevanceScore != null ? `${Math.round(attribute.relevanceScore * 100)}%` : '—'} />
            <Detail label="Validation state" value={statusLabel(attribute)} />
          </div>

          <div className="rounded-md border border-border bg-muted/20 px-4 py-3">
            <p className="text-xs font-semibold">Validation trail</p>
            <ul className="mt-2 space-y-1.5">
              {checks.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-[11px]">
                  {c.ok ? <Check className="mt-0.5 size-3 shrink-0 text-success" /> : <X className="mt-0.5 size-3 shrink-0 text-muted-foreground" />}
                  <span className={c.ok ? '' : 'text-muted-foreground'}>{c.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {attribute.value !== null && (
            <div>
              <p className="mb-2 text-xs font-semibold">Reviewer actions</p>
              {editing ? (
                <div className="space-y-2">
                  <Input
                    id="decision-edit-value"
                    name="correctedValue"
                    value={editValue}
                    onChange={e => setEditValue(e.target.value)}
                    placeholder={`Corrected value for ${attribute.attribute}…`}
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => decide('edit', editValue.trim() || undefined)} disabled={!editValue.trim() || busy === 'edit'}>
                      {busy === 'edit' ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Check className="mr-1 size-3.5" />} Save correction
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" variant="outline" onClick={() => decide('accept')} disabled={busy !== null || attribute.decision?.action === 'accepted'}>
                    {busy === 'accept' ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Check className="mr-1 size-3.5" />} Accept
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditing(true); setEditValue(attribute.value ?? '') }} disabled={busy !== null}>
                    <Pencil className="mr-1 size-3.5" /> Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => decide('unknown')} disabled={busy !== null}>
                    {busy === 'unknown' ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <CircleSlash className="mr-1 size-3.5" />} Mark Unknown
                  </Button>
                  <Button size="sm" variant="outline" className="border-destructive/35 text-destructive hover:bg-destructive/10" onClick={() => decide('flag')} disabled={busy !== null || attribute.decision?.action === 'flagged'}>
                    {busy === 'flag' ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Flag className="mr-1 size-3.5" />} Flag Conflict
                  </Button>
                </div>
              )}
              <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
                Decisions persist across re-enrichment runs and are recorded in the validation trail.
              </p>
            </div>
          )}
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
