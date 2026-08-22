// ─────────────────────────────────────────────────────────────────────────────
// ProductIntel domain model.
// Single source of truth for the enrichment pipeline: documents, chunks,
// evidence, attributes, products, runs and validation issues.
//
// Anti-hallucination contract encoded in these types:
//  - ProductAttribute.value is null  ⇒ nothing was found in any source
//  - status 'Unknown'                ⇒ no evidence existed (never fabricate)
//  - status 'Conflicting'            ⇒ sources disagree; competingEvidence
//                                       preserves BOTH sides
// ─────────────────────────────────────────────────────────────────────────────

// ── Provenance ───────────────────────────────────────────────────────────────

export type SourceKind =
  | 'Datasheet'
  | 'Catalog'
  | 'Manual'
  | 'Web'
  | 'InputRecord' // the sparse UniHack input row itself
  | 'Demo'

export interface Source {
  id: string
  name: string
  kind: SourceKind
  url?: string | null
  documentId?: string | null
  uploadedAt?: string
}

export interface Evidence {
  id: string
  attributeName: string
  rawText: string
  sourceId: string
  sourceName: string
  sourceKind: SourceKind
  documentId?: string | null
  page?: number | null
  chunkIndex?: number | null
  /** BM25 relevance normalized to 0..1 against the best hit for that query. */
  relevanceScore?: number | null
  extractedValue?: string | null
  extractedUnit?: string | null
}

// ── Documents & chunks ───────────────────────────────────────────────────────

export type DocumentStatus = 'Processing' | 'Indexed' | 'Failed'
export type DocumentKind = 'Datasheet' | 'Catalog' | 'Manual' | 'SDS' | 'Other'

/** Page-aware chunk. Chunks NEVER cross page boundaries. */
export interface DocumentChunk {
  id: string
  documentId: string
  page: number
  chunkIndex: number
  text: string
}

export interface ProductDocument {
  id: string
  name: string
  kind: DocumentKind
  status: DocumentStatus
  sizeBytes: number
  pageCount: number
  chunkCount: number
  /** SKUs/MPNs this document was explicitly associated with at upload time. */
  associatedSkus: string[]
  productsReferenced: string[]
  uploadDate: string
  error?: string
  /** Source file format — CSV documents are serialized to labeled lines. */
  format?: 'pdf' | 'csv'
}

// ── Attributes ───────────────────────────────────────────────────────────────

/**
 * Verified      — extracted from an uploaded document with page-level evidence
 * Needs Review  — real value derived only from the sparse input record
 * Conflicting   — two or more sources disagree; both preserved
 * Unknown       — no evidence found anywhere; value must stay null
 */
export type ValidationStatus = 'Verified' | 'Needs Review' | 'Conflicting' | 'Unknown'

/** Recorded human decision on an attribute (Evidence Inspector actions). */
export interface AttributeDecision {
  action: 'accepted' | 'edited' | 'unknown' | 'flagged'
  /** New value when action === 'edited'; previous value kept for unknown. */
  value?: string
  at: string
}

export interface ProductAttribute {
  attribute: string
  value: string | null
  unit: string | null
  /** 0..1 */
  confidence: number
  status: ValidationStatus
  evidenceSnippet: string | null
  sourceDocument: string | null
  sourceUrl?: string | null
  page: number | null
  relevanceScore: number | null
  /** Populated when status === 'Conflicting'. */
  competingEvidence?: Evidence[]
  origin: 'document' | 'input' | 'demo'
  /** Present once a human recorded a decision via the Evidence Inspector. */
  decision?: AttributeDecision
}

// ── Products ─────────────────────────────────────────────────────────────────

/** Exact UniHack input schema — the only product fields we receive.
 *  Arbitrary evaluation datasets are projected onto this canonical shape at
 *  import time via the semantic schema mapper; unrecognized source columns
 *  are preserved verbatim in `passthrough` and never dropped. */
export interface InputProductRow {
  Mfg_Part_Num: string
  Part_Desc: string
  E1_Brand: string
  Unilog_Brand: string
  DIB_Brand: string
  Part_Manuf: string
  /** Original CSV columns with no recognized semantic role, kept verbatim. */
  passthrough?: Record<string, string>
}

/** One recognized semantic-field → source-column mapping. */
export interface SemanticFieldMapping {
  field: string
  label: string
  column: string
}

/** Pre-import CSV validation report (shown to the user before committing). */
export interface DatasetValidationReport {
  fileName: string
  fileSizeBytes: number
  encodingOk: boolean
  columnCount: number
  detectedRows: number
  blankRowsSkipped: number
  malformedRows: number
  requiredPresent: boolean
  missingHeaders: string[]
  unexpectedHeaders: string[]
  emptySkuRows: number
  exactDuplicateRows: number
  duplicatePartNumbers: { sku: string; occurrences: number }[]
  duplicatePartNumberCount: number
  blockingError: string | null
  /** Semantic fields recognized in the input (schema-mapping layer). */
  mappings: SemanticFieldMapping[]
  /** Original columns kept as passthrough without a semantic role. */
  unmappedColumns: string[]
  /** Core semantic fields with no matching column (graceful degradation). */
  missingCoreFields: string[]
}

export type ProductStatus = 'Validated' | 'Needs review' | 'Investigate' | 'Unenriched'

export interface EnrichedProduct extends InputProductRow {
  id: string
  manufacturerName: string | null
  brandName: string | null
  productName: string | null
  category: {
    dept: string | null
    class: string | null
    fine: string | null
    classpath: string | null
  }
  attributes: ProductAttribute[]
  /** 0..100 */
  iqScore: number
  /** 0..1 */
  completeness: number
  /** 0..1 */
  confidence: number
  /** 0..1 */
  sourceCoverage: number
  /** 0..1 — conflict/low-confidence penalty factor (IQ explainer). */
  validation?: number
  /** Number of probed specification slots used for completeness. */
  probedCount?: number
  status: ProductStatus
  enrichedAt?: string
  runId?: string
}

// ── Enrichment runs ──────────────────────────────────────────────────────────

export type StageName =
  | 'Identifying product'
  | 'Resolving manufacturer & brand'
  | 'Classifying product'
  | 'Retrieving evidence'
  | 'Extracting candidate attributes'
  | 'Normalizing values'
  | 'Detecting conflicts'
  | 'Validating attributes'
  | 'Calculating confidence'
  | 'Generating Product IQ'
  | 'Preparing commerce-ready record'

export interface StageResult {
  name: StageName
  /** done = completed · warning = completed with findings · skipped = not applicable · failed = errored */
  status: 'done' | 'warning' | 'failed' | 'skipped'
  detail: string
}

export interface EnrichmentRun {
  id: string
  createdAt: string
  updatedAt: string
  status: 'running' | 'completed' | 'failed' | 'cancelled' | 'archived'
  total: number
  processed: number
  succeeded: number
  failed: number
  /**
   * Per-row work items. Keys are `<SKU>#<datasetIndex>` so duplicate part
   * numbers still produce one output row each (row-for-row fidelity).
   */
  entries: { key: string; sku: string }[]
  errors: { sku: string; message: string }[]
  results: Record<string, EnrichedProduct>
}

// ── Validation queue ─────────────────────────────────────────────────────────

export type IssueType =
  | 'Attribute conflict'
  | 'Missing attribute'
  | 'Low confidence'
  | 'Unverified value'
  | 'Normalization issue'
  | 'Potential product mismatch'
  | 'Reviewer flag'

export interface ValidationIssue {
  id: string
  type: IssueType
  sku: string
  product: string
  attribute: string
  sourceAValue: string
  sourceBValue: string
  recommendation: string
  reasoning: string
  /** 0..1 */
  confidence: number
  severity: 'high' | 'medium' | 'low'
  status: 'open' | 'approved' | 'edited' | 'investigating' | 'unknown'
  evidence?: Evidence[]
}

/** Signed-in account as exposed to the client (never includes credentials). */
export interface SessionUser {
  id: string
  name: string
  email: string
  createdAt: string
  prefs: {
    defaultBatchSize?: number
    autoScrollRunLog?: boolean
  }
}
