import 'server-only'
import { extractText, getDocumentProxy } from 'unpdf'
import type { DocumentChunk } from '@/types/rag'

/**
 * Real PDF ingestion: extracts text page-by-page (page boundaries are
 * preserved — the PDF is never flattened into one blob) and produces
 * page-aware chunks for retrieval.
 */

export interface PdfExtraction {
  pageCount: number
  pages: string[]
}

export async function extractPdfPages(buffer: Buffer): Promise<PdfExtraction> {
  const pdf = await getDocumentProxy(new Uint8Array(buffer))
  const { totalPages, text } = await extractText(pdf, { mergePages: false })
  const pages = Array.isArray(text) ? text : [text]
  return { pageCount: totalPages ?? pages.length, pages }
}

export interface ChunkOptions {
  maxChars?: number
  overlapChars?: number
}

/**
 * Split a page's text into overlapping chunks. Chunking happens strictly
 * inside a single page so every chunk keeps a truthful page number.
 */
export function chunkPageText(pageText: string, page: number, documentId: string, opts: ChunkOptions = [] as never as ChunkOptions): Omit<DocumentChunk, 'id'>[] {
  const maxChars = opts.maxChars ?? 1200
  const overlap = opts.overlapChars ?? 150

  // Normalize whitespace but keep paragraph/sentence structure.
  const normalized = pageText.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').trim()
  if (!normalized) return []

  const segments = splitIntoSegments(normalized)
  const chunks: string[] = []
  let current = ''

  // Segments are joined with NEWLINES so line-oriented structure ("Label: value")
  // survives chunking — the labeled-line extractor depends on it.
  for (const seg of segments) {
    if ((current + '\n' + seg).trim().length > maxChars && current) {
      chunks.push(current.trim())
      // carry overlap from the tail of the previous chunk
      current = current.slice(-overlap) + '\n' + seg
    } else {
      current = current ? `${current}\n${seg}` : seg
    }
  }
  if (current.trim()) chunks.push(current.trim())

  return chunks.map((text, chunkIndex) => ({
    documentId,
    page,
    chunkIndex,
    text,
  }))
}

function splitIntoSegments(text: string): string[] {
  // Prefer paragraphs; fall back to sentences; fall back to hard slices.
  const paragraphs = text.split(/\n{2,}/).flatMap(p => p.split(/\n/).filter(Boolean))
  const segments: string[] = []
  for (const para of paragraphs) {
    if (para.length <= 400) {
      segments.push(para)
      continue
    }
    const sentences = para.match(/[^.!?;]+[.!?;]?/g) ?? [para]
    for (const s of sentences) {
      if (s.length <= 400) segments.push(s)
      else {
        for (let i = 0; i < s.length; i += 380) segments.push(s.slice(i, i + 380))
      }
    }
  }
  return segments
}

export function makeChunkId(documentId: string, page: number, chunkIndex: number): string {
  return `${documentId}:p${page}:c${chunkIndex}`
}
