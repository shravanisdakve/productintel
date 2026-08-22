'use client'

import type {
  DatasetValidationReport,
  EnrichedProduct,
  EnrichmentRun,
  ProductDocument,
  SessionUser,
  StageResult,
  ValidationIssue,
} from '@/types/rag'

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

/** Shared multipart CSV upload to /api/dataset with progress reporting. */
interface DatasetXhrBody {
  ok?: boolean
  count?: number
  sourceName?: string
  report?: DatasetValidationReport
  error?: string
}

function datasetXhr<T>(
  file: File,
  mode: 'validate' | 'import',
  handle: (body: DatasetXhrBody, status: number) => T,
  onProgress?: (pct: number) => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/dataset')
    xhr.upload.onprogress = e => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      let body: DatasetXhrBody
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`))
        return
      }
      try {
        resolve(handle(body, xhr.status))
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Upload failed'))
      }
    }
    xhr.onerror = () => reject(new Error('Network error during upload'))
    const fd = new FormData()
    fd.append('file', file)
    fd.append('mode', mode)
    xhr.send(fd)
  })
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
    datasetXhr<{ ok: boolean; count: number; sourceName: string }>(file, 'import', (body, status) => {
      if (status >= 200 && status < 300 && body.ok) return { ok: true, count: body.count ?? 0, sourceName: body.sourceName ?? '' }
      throw new Error(body.error ?? `Upload failed (${status})`)
    }, onProgress),

  /** Validate a CSV without importing — returns the report shown before commit. */
  validateDataset: (file: File, onProgress?: (pct: number) => void) =>
    datasetXhr<DatasetValidationReport>(file, 'validate', (body, status) => {
      if (status >= 200 && status < 300 && body.ok && body.report) return body.report
      throw new Error(body.error ?? `Validation failed (${status})`)
    }, onProgress),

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

  /** Record a human decision on an attribute (Evidence Inspector actions). */
  decideAttribute: (
    sku: string,
    attribute: string,
    action: 'accept' | 'edit' | 'unknown' | 'flag' | 'reset',
    value?: string,
  ) =>
    fetch('/api/products/decision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku, attribute, action, value }),
    }).then(r => json<{ ok: boolean }>(r)),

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

  issueAction: (id: string, action: 'approve' | 'edit' | 'unknown' | 'investigate' | 'reset', value?: string) =>
    fetch('/api/issues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, value }),
    }).then(r => json<{ ok: boolean }>(r)),

  // ── Account / session ───────────────────────────────────────────────────
  sessionUser: () =>
    fetch('/api/auth/session', { cache: 'no-store' }).then(r => json<{ user: SessionUser | null }>(r)),

  signUp: (name: string, email: string, password: string) =>
    fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    }).then(r => json<{ user?: SessionUser; error?: string }>(r)),

  signIn: (email: string, password: string) =>
    fetch('/api/auth/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).then(r => json<{ user?: SessionUser; error?: string }>(r)),

  signOut: () =>
    fetch('/api/auth/signout', { method: 'POST' }).then(r => json<{ ok: boolean }>(r)),

  updateProfile: (patch: { name?: string; email?: string }) =>
    fetch('/api/auth/session', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then(r => json<{ user?: SessionUser; error?: string }>(r)),

  updatePrefs: (prefs: Record<string, unknown>) =>
    fetch('/api/auth/session', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefs }),
    }).then(r => json<{ user?: SessionUser; error?: string }>(r)),

  changePassword: (currentPassword: string, newPassword: string) =>
    fetch('/api/auth/session', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    }).then(r => json<{ ok?: boolean; error?: string }>(r)),
}
