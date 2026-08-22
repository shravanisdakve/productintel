'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, CheckCircle2, Database, FileText, Loader2, Plus, Trash2, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { ProductDocument } from '@/types/rag'
import { api } from '@/lib/client/api'

const KINDS = ['Datasheet', 'Catalog', 'Manual', 'SDS', 'Other']

export default function KnowledgePage() {
  const [docs, setDocs] = useState<ProductDocument[]>([])
  const [kind, setKind] = useState('Datasheet')
  const [skus, setSkus] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    api.documents().then(r => setDocs(r.documents)).catch(() => {})
  }, [])

  useEffect(refresh, [refresh])

  const upload = async (file: File) => {
    setUploading(true)
    setError(null)
    try {
      const res = await api.uploadDocument(file, kind, skus)
      if (res.document.status === 'Failed') {
        setError(`"${res.document.name}" could not be processed: ${res.document.error}`)
      }
      refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const remove = async (id: string) => {
    await fetch(`/api/documents/${id}`, { method: 'DELETE' })
    refresh()
  }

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

        {error && (
          <Card className="rounded-md border-destructive/35 bg-destructive/10 shadow-none">
            <CardContent className="flex items-center gap-2 px-5 py-3 text-xs text-destructive">
              <AlertTriangle className="size-4 shrink-0" /> {error}
            </CardContent>
          </Card>
        )}

        <Card className="rounded-md border-border/80 shadow-none">
          <CardContent className="flex flex-col items-start justify-between gap-4 px-5 py-6 lg:flex-row lg:items-center">
            <div className="flex items-center gap-4">
              <div className="flex size-11 items-center justify-center rounded-md bg-primary/10 text-primary">
                <UploadCloud className="size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Add technical documents</p>
                <p className="mt-1 text-xs text-muted-foreground">PDF or CSV up to 50 MB · page-aware chunking · optional SKU association</p>
              </div>
            </div>
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
              <select
                value={kind}
                onChange={e => setKind(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                aria-label="Document type"
              >
                {KINDS.map(k => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
              <Input
                id="doc-skus"
                name="associatedSkus"
                value={skus}
                onChange={e => setSkus(e.target.value)}
                placeholder="Associate SKUs (comma-separated)"
                className="h-8 w-full text-xs sm:w-64"
              />
              <label className="cursor-pointer">
                <Button asChild size="sm" disabled={uploading}>
                  <span>
                    {uploading ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                    {uploading ? 'Ingesting…' : 'Upload documents'}
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.csv"
                      disabled={uploading}
                      onChange={e => {
                        const f = e.target.files?.[0]
                        if (f) void upload(f)
                        e.currentTarget.value = ''
                      }}
                    />
                  </span>
                </Button>
              </label>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-md border-border/80 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-4">
            <div className="flex items-center gap-2">
              <Database className="size-4 text-primary" />
              <CardTitle className="text-sm">Indexed knowledge sources</CardTitle>
            </div>
            <span className="font-mono text-xs text-muted-foreground">{docs.length} document(s)</span>
          </CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  {['Document name', 'Type', 'Associated SKUs', 'Pages', 'Chunks', 'Status', 'Upload date', ''].map(h => (
                    <th key={h} className="px-5 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {docs.map(d => (
                  <tr key={d.id} className="hover:bg-muted/30">
                    <td className="px-5 py-4 font-medium">
                      <span className="inline-flex items-center gap-2">
                        <FileText className="size-4 text-primary" />
                        {d.name}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">{d.kind}</td>
                    <td className="px-5 py-4 font-mono">{d.associatedSkus.length > 0 ? d.associatedSkus.join(', ') : '—'}</td>
                    <td className="px-5 py-4 font-mono">{d.pageCount || '—'}</td>
                    <td className="px-5 py-4 font-mono">{d.chunkCount || '—'}</td>
                    <td className="px-5 py-4">
                      {d.status === 'Indexed' && (
                        <span className="inline-flex items-center gap-1 text-success">
                          <CheckCircle2 className="size-3.5" /> Indexed
                        </span>
                      )}
                      {d.status === 'Processing' && (
                        <span className="inline-flex items-center gap-1 text-warning">
                          <Loader2 className="size-3.5 animate-spin" /> Processing
                        </span>
                      )}
                      {d.status === 'Failed' && (
                        <span className="inline-flex items-center gap-1 text-destructive">
                          <AlertTriangle className="size-3.5" /> Failed
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-muted-foreground">{new Date(d.uploadDate).toLocaleDateString()}</td>
                    <td className="px-5 py-4 text-right">
                      <button onClick={() => remove(d.id)} className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${d.name}`}>
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {docs.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center text-muted-foreground">
                      No documents indexed yet. Upload a manufacturer PDF to enable evidence-backed enrichment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
