'use client'

import type { EnrichedProduct, EnrichmentRun, ProductDocument, StageResult, ValidationIssue } from '@/types/rag'

/**
 * Typed browser-side access to the ProductIntel enrichment API.
 */

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`)
  }
  return res.json() as Promise<T>
}

export interface AppState {
  demoMode: boolean
  dataset: { loadedAt: string; sourceName: string; count: number } | null
  documents: { total: number; indexed: number; failed: number }
  lastRun: {
    id: string
    status: EnrichmentRun['status']
    createdAt: string
    updatedAt: string
    total: number
    processed: number
    succeeded: number
    failed: number
  } | null
}

export const api = {
  state: () => fetch('/api/state', { cache: 'no-store' }).then(r => json<AppState>(r)),

  loadBundledDataset: () =>
    fetch('/api/dataset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'bundled' }),
    }).then(r => json<{ ok: boolean; count: number; sourceName?: string }>(r)),

  /** Upload a custom input CSV (multipart). Uses XHR to report upload progress. */
  uploadDataset: (file: File, onProgress?: (pct: number) => void) =>
    new Promise<{ ok: boolean; count: number; sourceName: string }>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', '/api/dataset')
      xhr.upload.onprogress = e => {
        if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100))
      }
      xhr.onload = () => {
        let body: { ok?: boolean; count?: number; sourceName?: string; error?: string }
        try {
          body = JSON.parse(xhr.responseText)
        } catch {
          reject(new Error(`Upload failed (${xhr.status})`))
          return
        }
        if (xhr.status >= 200 && xhr.status < 300 && body.ok) {
          resolve({ ok: true, count: body.count ?? 0, sourceName: body.sourceName ?? '' })
        } else {
          reject(new Error(body.error ?? `Upload failed (${xhr.status})`))
        }
      }
      xhr.onerror = () => reject(new Error('Network error during upload'))
      const fd = new FormData()
      fd.append('file', file)
      xhr.send(fd)
    }),

  enrichSingle: (sku: string) =>
    fetch('/api/enrich', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku }),
    }).then(r => json<{ product: EnrichedProduct; stages: StageResult[] }>(r)),

  startBatch: (opts: { limit?: number } = {}) =>
    fetch('/api/enrich/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts),
    }).then(r => json<{ runId: string; total: number }>(r)),

  resumeBatch: (runId: string) =>
    fetch('/api/enrich/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resume: runId }),
    }).then(r => json<{ runId: string; total: number; resumed: boolean }>(r)),

  batchStatus: (runId: string) =>
    fetch(`/api/enrich/batch/${runId}`, { cache: 'no-store' }).then(
      r =>
        json<
          Omit<EnrichmentRun, 'results'> & { sampleResults?: EnrichedProduct[] }
        >(r),
    ),

  products: () =>
    fetch('/api/products', { cache: 'no-store' }).then(r => json<{ count: number; products: EnrichedProduct[] }>(r)),

  documents: () =>
    fetch('/api/documents', { cache: 'no-store' }).then(r => json<{ documents: ProductDocument[] }>(r)),

  uploadDocument: (file: File, kind: string, skus: string) => {
    const form = new FormData()
    form.append('file', file)
    form.append('kind', kind)
    form.append('skus', skus)
    return fetch('/api/documents', { method: 'POST', body: form }).then(r => json<{ document: ProductDocument }>(r))
  },

  issues: () =>
    fetch('/api/issues', { cache: 'no-store' }).then(r => json<{ issues: ValidationIssue[]; openCount: number }>(r)),

  issueAction: (id: string, action: 'approve' | 'edit' | 'investigate' | 'reset', value?: string) =>
    fetch('/api/issues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, value }),
    }).then(r => json<{ ok: boolean }>(r)),
}
