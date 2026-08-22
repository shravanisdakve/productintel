import 'server-only'
import { promises as fs } from 'fs'
import path from 'path'
import { randomUUID } from 'crypto'
import type { DocumentChunk, DocumentKind, ProductDocument } from '@/types/rag'
import { paths, readJson, writeJson, removeDir, ensureDataDirs } from '@/lib/store'
import { extractPdfPages, chunkPageText, makeChunkId } from '@/lib/ingest/pdf'
import { extractCsvPages } from '@/lib/ingest/csv-doc'
import { Bm25Index, type IndexedChunk } from '@/lib/retrieval/bm25'

/**
 * Document registry: persists uploaded PDFs, page-aware chunks and metadata.
 * Also maintains a lazily-built BM25 index over all indexed chunks.
 */

/** Document ids are server-generated UUIDs — reject anything else (path traversal). */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isSafeId(id: string): boolean {
  return UUID_RE.test(id)
}

function docDir(id: string): string | null {
  return isSafeId(id) ? path.join(paths.documentsDir, id) : null
}

export async function savePdfUpload(params: {
  fileName: string
  buffer: Buffer
  kind: DocumentKind
  associatedSkus: string[]
}): Promise<{ document: ProductDocument }> {
  await ensureDataDirs()
  const id = randomUUID()
  const dir = docDir(id)
  await fs.mkdir(dir, { recursive: true })
  // CSV datasheets/catalogs are first-class sources alongside PDFs.
  const isCsv = /\.csv$/i.test(params.fileName)
  await fs.writeFile(path.join(dir, isCsv ? 'source.csv' : 'source.pdf'), params.buffer)

  const meta: ProductDocument = {
    id,
    name: params.fileName,
    kind: params.kind,
    status: 'Processing',
    sizeBytes: params.buffer.length,
    pageCount: 0,
    chunkCount: 0,
    associatedSkus: params.associatedSkus,
    productsReferenced: [],
    uploadDate: new Date().toISOString(),
    format: isCsv ? 'csv' : 'pdf',
  }
  await writeJson(path.join(dir, 'meta.json'), meta)
  return { document: meta }
}

/** Extract text, build chunks and index the document. Returns final metadata. */
export async function processDocument(id: string): Promise<ProductDocument | null> {
  const dir = docDir(id)
  const meta = await readJson<ProductDocument>(path.join(dir, 'meta.json'))
  if (!meta) return null

  try {
    let pageCount: number
    let pages: string[]
    if (meta.format === 'csv' || /\.csv$/i.test(meta.name)) {
      const buffer = await fs.readFile(path.join(dir, 'source.csv'))
      ;({ pageCount, pages } = await extractCsvPages(buffer))
    } else {
      const buffer = await fs.readFile(path.join(dir, 'source.pdf'))
      ;({ pageCount, pages } = await extractPdfPages(buffer))
    }

    const chunks: DocumentChunk[] = []
    pages.forEach((pageText, i) => {
      const pageNum = i + 1
      for (const c of chunkPageText(pageText, pageNum, id)) {
        chunks.push({ id: makeChunkId(id, c.page, c.chunkIndex), ...c })
      }
    })

    // Products explicitly referenced: declared SKUs + any SKU-like tokens found in the text
    const referenced = new Set(meta.associatedSkus)
    for (const p of pages) {
      for (const sku of meta.associatedSkus) {
        if (sku.length >= 4 && p.toUpperCase().includes(sku.toUpperCase())) referenced.add(sku)
      }
    }

    const done: ProductDocument = {
      ...meta,
      status: 'Indexed',
      pageCount,
      chunkCount: chunks.length,
      productsReferenced: [...referenced],
    }
    await writeJson(path.join(dir, 'chunks.json'), chunks)
    await writeJson(path.join(dir, 'meta.json'), done)
    indexCache = null // invalidate
    return done
  } catch (err) {
    const failed: ProductDocument = {
      ...meta,
      status: 'Failed',
      error: err instanceof Error ? err.message : 'Document could not be processed',
    }
    await writeJson(path.join(dir, 'meta.json'), failed)
    return failed
  }
}

export async function listDocuments(): Promise<ProductDocument[]> {
  await ensureDataDirs()
  try {
    const entries = await fs.readdir(paths.documentsDir)
    const metas = await Promise.all(
      entries.map(e => readJson<ProductDocument>(path.join(paths.documentsDir, e, 'meta.json'))),
    )
    return metas.filter((m): m is ProductDocument => m !== null).sort((a, b) => b.uploadDate.localeCompare(a.uploadDate))
  } catch {
    return []
  }
}

export async function getDocument(id: string): Promise<ProductDocument | null> {
  const dir = docDir(id)
  if (!dir) return null
  return readJson<ProductDocument>(path.join(dir, 'meta.json'))
}

export async function getChunks(id: string): Promise<DocumentChunk[]> {
  const dir = docDir(id)
  if (!dir) return []
  return (await readJson<DocumentChunk[]>(path.join(dir, 'chunks.json'))) ?? []
}

export async function deleteDocument(id: string): Promise<boolean> {
  const dir = docDir(id)
  if (!dir) return false
  const meta = await readJson<ProductDocument>(path.join(dir, 'meta.json'))
  if (!meta) return false
  await removeDir(dir)
  indexCache = null
  return true
}

// ── Retrieval over all indexed documents ─────────────────────────────────────

let indexCache: { builtAt: number; index: Bm25Index; docIds: string[] } | null = null

/**
 * Build (or reuse) a BM25 index across every indexed document chunk.
 * Scoped searches pass document ids so evidence stays attributable.
 */
export async function getRetrievalIndex(): Promise<{ index: Bm25Index; documentIds: string[] }> {
  const docs = await listDocuments()
  const indexedDocs = docs.filter(d => d.status === 'Indexed')
  const docIds = indexedDocs.map(d => d.id)

  if (indexCache && indexCache.docIds.join(',') === docIds.join(',')) {
    return { index: indexCache.index, documentIds: docIds }
  }

  const index = new Bm25Index()
  for (const doc of indexedDocs) {
    const chunks = await getChunks(doc.id)
    for (const c of chunks) index.add(c as IndexedChunk)
  }
  indexCache = { builtAt: Date.now(), index, docIds }
  return { index, documentIds: docIds }
}

/** Documents associated with a given SKU (declared or detected). */
export async function documentsForSku(sku: string): Promise<ProductDocument[]> {
  const docs = await listDocuments()
  const up = sku.toUpperCase()
  return docs.filter(
    d =>
      d.status === 'Indexed' &&
      (d.associatedSkus.some(s => s.toUpperCase() === up) ||
        d.productsReferenced.some(s => s.toUpperCase() === up)),
  )
}
