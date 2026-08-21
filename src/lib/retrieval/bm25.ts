/**
 * Deterministic local retrieval: BM25 over page-aware document chunks.
 *
 * No external vector store or embedding API is required — relevance is
 * computed locally and explainably. Every hit carries its document, page
 * and chunk so evidence provenance is preserved end-to-end.
 */

export interface IndexedChunk {
  id: string
  documentId: string
  page: number
  chunkIndex: number
  text: string
}

export interface SearchHit extends IndexedChunk {
  score: number
  /** BM25 score normalized to 0..1 relative to the best hit for this query. */
  relevanceScore: number
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
  'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that', 'the', 'to', 'was', 'were',
  'will', 'with', 'this', 'these', 'those', 'per', 'each',
])

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9./°]+/)
    .filter(t => t.length > 1 && !STOPWORDS.has(t))
    .map(t => (t.length > 4 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t))
}

interface DocEntry {
  chunk: IndexedChunk
  tf: Map<string, number>
  length: number
}

export class Bm25Index {
  private docs: DocEntry[] = []
  private df = new Map<string, number>()
  private totalLength = 0

  private readonly k1 = 1.4
  private readonly b = 0.72

  add(chunk: IndexedChunk): void {
    const tokens = tokenize(chunk.text)
    const tf = new Map<string, number>()
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1)
    this.docs.push({ chunk, tf, length: tokens.length })
    this.totalLength += tokens.length
    for (const term of tf.keys()) this.df.set(term, (this.df.get(term) ?? 0) + 1)
  }

  get size(): number {
    return this.docs.length
  }

  /**
   * Search the index.
   * @param scopeDocumentIds restrict hits to these documents (evidence scoping)
   */
  search(query: string, opts: { scopeDocumentIds?: string[]; limit?: number } = {}): SearchHit[] {
    const limit = opts.limit ?? 8
    const queryTerms = tokenize(query)
    if (queryTerms.length === 0 || this.docs.length === 0) return []

    const avgLen = this.totalLength / this.docs.length || 1
    const N = this.docs.length
    const scope = opts.scopeDocumentIds ? new Set(opts.scopeDocumentIds) : null

    const scored: { doc: DocEntry; score: number }[] = []
    for (const doc of this.docs) {
      if (scope && !scope.has(doc.chunk.documentId)) continue
      let score = 0
      for (const term of queryTerms) {
        const f = doc.tf.get(term)
        if (!f) continue
        const n = this.df.get(term) ?? 0
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5))
        score += idf * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + this.b * (doc.length / avgLen))))
      }
      if (score > 0) scored.push({ doc, score })
    }

    scored.sort((a, b2) => b2.score - a.score)
    const top = scored.slice(0, limit)
    const best = top[0]?.score ?? 1
    return top.map(({ doc, score }) => ({
      ...doc.chunk,
      score,
      relevanceScore: best > 0 ? Math.min(1, score / best) : 0,
    }))
  }
}
