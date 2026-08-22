import 'server-only'
import { randomUUID } from 'crypto'
import type {
  EnrichedProduct,
  Evidence,
  InputProductRow,
  ProductAttribute,
  StageName,
  StageResult,
  ValidationStatus,
} from '@/types/rag'
import { documentsForSku, getRetrievalIndex } from '@/lib/documents'
import { extractCandidates, type Candidate } from '@/lib/enrich/patterns'
import { classifyProduct, probesForProduct } from '@/lib/enrich/classify'
import { computeProductIq, productStatusFromIq } from '@/lib/enrich/iq'
import { titleCaseLabel, valuesConflict } from '@/lib/enrich/normalize'

/**
 * Real enrichment pipeline. Every stage below performs an actual operation;
 * the UI pipeline visualization renders these results verbatim.
 *
 *   identify → classify → retrieve → extract → normalize → validate → score
 *
 * Anti-hallucination guarantees enforced here:
 *  - a value exists ONLY because matching text was found in a source
 *  - document-sourced ⇒ Verified, input-record-sourced ⇒ Needs Review
 *  - disagreeing sources ⇒ Conflicting with BOTH evidences preserved
 *  - nothing found ⇒ value null, status Unknown
 */

const BRAND_PLACEHOLDERS = /^(--\s*unbranded\s*--|--\s*no\s*(unilog|dib)\s*brand\s*--|commodity\s*-\s*unbranded)$/i

export interface EnrichmentOutput {
  product: EnrichedProduct
  stages: StageResult[]
}

interface EvidenceCandidate extends Candidate {
  evidence: Omit<Evidence, 'id' | 'attributeName'>
}

export async function enrichProduct(row: InputProductRow): Promise<EnrichmentOutput> {
  const stages: StageResult[] = []
  try {
    return await enrichProductInner(row, stages)
  } catch (err) {
    // The failing stage is whatever hasn't completed yet — mark it honestly.
    const failedName = STAGE_ORDER[stages.length] ?? 'Preparing commerce-ready record'
    if (!stages.some(s => s.name === failedName)) {
      stages.push({
        name: failedName,
        status: 'failed',
        detail: err instanceof Error ? err.message : 'Unexpected pipeline error',
      })
    }
    throw Object.assign(err instanceof Error ? err : new Error('Enrichment failed'), { stages })
  }
}

const STAGE_ORDER: StageName[] = [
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

async function enrichProductInner(row: InputProductRow, stages: StageResult[]): Promise<EnrichmentOutput> {
  const sku = row.Mfg_Part_Num.trim()
  const desc = row.Part_Desc.trim()

  // ── 1. Identify product ───────────────────────────────────────────────────
  const mfgMatch = /^(.*?)\s*\(([A-Za-z0-9]{2,6})\)\s*$/.exec(row.Part_Manuf.trim())
  const manufacturerName = mfgMatch ? mfgMatch[1].trim() : row.Part_Manuf.trim() || null
  const brandCandidates = [row.E1_Brand, row.DIB_Brand, row.Unilog_Brand]
  let brandName: string | null = null
  for (const b of brandCandidates) {
    if (b && !BRAND_PLACEHOLDERS.test(b)) {
      brandName = b
      break
    }
  }
  stages.push({
    name: 'Identifying product',
    status: sku ? 'done' : 'warning',
    detail: `${sku ? `SKU ${sku}` : 'No part number provided — record will export with blank identifiers'}${desc ? ` · description present` : ' · no description available'}`,
  })

  // ── 2. Resolve manufacturer & brand ───────────────────────────────────────
  // Manufacturer ≠ Brand: separate concepts, resolved from separate fields.
  stages.push({
    name: 'Resolving manufacturer & brand',
    status: manufacturerName || brandName ? 'done' : 'skipped',
    detail: `${manufacturerName ? `manufacturer ${manufacturerName}` : 'manufacturer Unknown'} · ${brandName ? `brand ${brandName}` : 'brand Unknown'} — kept as separate identities`,
  })

  // ── 3. Classify product ───────────────────────────────────────────────────
  const classification = classifyProduct(desc)
  stages.push({
    name: 'Classifying product',
    status: classification.matchedRule ? 'done' : 'skipped',
    detail: classification.matchedRule
      ? `${classification.classpath} (keyword rule "${classification.matchedRule}")`
      : 'No confident category rule matched — category fields left empty rather than guessed',
  })

  // ── 4. Retrieve evidence ──────────────────────────────────────────────────
  const skuDocs = await documentsForSku(sku)
  const { index, documentIds } = await getRetrievalIndex()
  const scopeIds = skuDocs.map(d => d.id)
  const hasAnyDocs = documentIds.length > 0

  interface RetrievalHit {
    text: string
    documentId: string
    documentName: string
    page: number
    chunkIndex: number
    relevanceScore: number
  }
  const hits: RetrievalHit[] = []

  if (!hasAnyDocs) {
    stages.push({
      name: 'Retrieving evidence',
      status: 'skipped',
      detail: 'Knowledge base is empty — upload documents to enable evidence-backed enrichment',
    })
  } else if (scopeIds.length === 0) {
    stages.push({
      name: 'Retrieving evidence',
      status: 'warning',
      detail: `No indexed document is associated with ${sku || 'this record'} — enrichment limited to the input record`,
    })
  } else {
    const probes = probesForProduct(desc)
    const seen = new Set<string>()
    for (const probe of probes) {
      const query = `${probe} ${sku} ${desc}`
      for (const hit of index.search(query, { scopeDocumentIds: scopeIds, limit: 3 })) {
        if (seen.has(hit.id)) continue
        seen.add(hit.id)
        hits.push({
          text: hit.text,
          documentId: hit.documentId,
          documentName: skuDocs.find(d => d.id === hit.documentId)?.name ?? hit.documentId,
          page: hit.page,
          chunkIndex: hit.chunkIndex,
          relevanceScore: hit.relevanceScore,
        })
      }
    }
    stages.push({
      name: 'Retrieving evidence',
      status: 'done',
      detail: `${hits.length} evidence passage(s) retrieved across ${scopeIds.length} document(s) via ${probes.length} targeted queries`,
    })
  }

  // ── 5. Extract candidate attributes ──────────────────────────────────────
  const evidenceCandidates: EvidenceCandidate[] = []

  // 4a. From retrieved document chunks (origin: document)
  for (const hit of hits) {
    for (const c of extractCandidates(hit.text)) {
      evidenceCandidates.push({
        ...c,
        evidence: {
          rawText: hit.text.slice(0, 300),
          sourceId: hit.documentId,
          sourceName: hit.documentName,
          sourceKind: 'Datasheet',
          documentId: hit.documentId,
          page: hit.page,
          chunkIndex: hit.chunkIndex,
          relevanceScore: hit.relevanceScore,
          extractedValue: c.value,
          extractedUnit: c.unit,
        },
      })
    }
  }

  // 4b. From the sparse input record itself (origin: input — weaker provenance)
  const inputCandidates = extractCandidates(desc)
  for (const c of inputCandidates) {
    evidenceCandidates.push({
      ...c,
      evidence: {
        rawText: desc,
        sourceId: 'input-record',
        sourceName: 'Input record (Part_Desc)',
        sourceKind: 'InputRecord',
        documentId: null,
        page: null,
        chunkIndex: null,
        relevanceScore: 1,
        extractedValue: c.value,
        extractedUnit: c.unit,
      },
    })
  }
  stages.push({
    name: 'Extracting candidate attributes',
    status: evidenceCandidates.length > 0 ? 'done' : 'skipped',
    detail: `${evidenceCandidates.length} specification candidate(s) extracted (${hits.length > 0 ? 'documents + input record' : 'input record only'})`,
  })

  // ── 6. Normalize values ──────────────────────────────────────────────────
  // Units were canonicalized during extraction; dedupe identical candidates here.
  const unique = new Map<string, EvidenceCandidate>()
  for (const c of evidenceCandidates) {
    const key = `${c.attribute.toLowerCase()}|${c.value.toLowerCase()}|${(c.unit ?? '').toLowerCase()}`
    if (!unique.has(key)) unique.set(key, c)
  }
  stages.push({
    name: 'Normalizing values',
    status: 'done',
    detail: `${unique.size} distinct normalized value(s) from ${evidenceCandidates.length} candidate(s)`,
  })

  // ── 6. Validate & detect conflicts ───────────────────────────────────────
  const byAttribute = new Map<string, EvidenceCandidate[]>()
  for (const c of unique.values()) {
    const list = byAttribute.get(c.attribute.toLowerCase()) ?? []
    list.push(c)
    byAttribute.set(c.attribute.toLowerCase(), list)
  }

  const attributes: ProductAttribute[] = []

  for (const [, cands] of byAttribute) {
    const label = titleCaseLabel(cands[0].attribute)
    const docCands = cands.filter(c => c.evidence.sourceKind !== 'InputRecord')
    const inputCands = cands.filter(c => c.evidence.sourceKind === 'InputRecord')

    // conflict check across ALL candidates of this attribute
    let conflicting = false
    let best: EvidenceCandidate = cands[0]
    for (const c of cands) {
      if (valuesConflict(c.value, best.value)) conflicting = true
      if (candidateRank(c) > candidateRank(best)) best = c
    }

    let status: ValidationStatus
    let confidence: number
    let competingEvidence: Evidence[] | undefined

    if (conflicting) {
      status = 'Conflicting'
      competingEvidence = pickCompeting(cands, label)
      confidence = round2(Math.min(...cands.map(candidateConfidence)) * 0.8)
    } else if (best.evidence.sourceKind === 'InputRecord') {
      status = 'Needs Review'
      confidence = candidateConfidence(best)
    } else {
      status = 'Verified'
      confidence = candidateConfidence(best)
    }

    attributes.push({
      attribute: label,
      value: best.value,
      unit: best.unit,
      confidence,
      status,
      evidenceSnippet: best.evidence.rawText,
      sourceDocument: best.evidence.sourceName,
      sourceUrl: null,
      page: best.evidence.page ?? null,
      relevanceScore: best.evidence.relevanceScore ?? null,
      competingEvidence,
      origin: best.evidence.sourceKind === 'InputRecord' ? 'input' : 'document',
    })
    void docCands
    void inputCands
  }

  // probed-but-unfound specs become honest Unknowns (counted in IQ, not exported)
  const probes = hasAnyDocs && scopeIds.length > 0 ? probesForProduct(desc) : []
  const knownLabels = new Set(attributes.map(a => a.attribute.toLowerCase()))
  for (const probe of probes) {
    const label = titleCaseLabel(probe.split(/\s+/).slice(0, 2).join(' '))
    if (!knownLabels.has(label.toLowerCase())) {
      attributes.push({
        attribute: label,
        value: null,
        unit: null,
        confidence: 0,
        status: 'Unknown',
        evidenceSnippet: null,
        sourceDocument: null,
        sourceUrl: null,
        page: null,
        relevanceScore: null,
        origin: 'document',
      })
      knownLabels.add(label.toLowerCase())
    }
  }

  const conflictCount = attributes.filter(a => a.status === 'Conflicting').length
  const unknownCount = attributes.filter(a => a.status === 'Unknown').length
  const valued = attributes.filter(a => a.value !== null)

  // ── 7. Detect conflicts (before validation, per workflow order) ──────────
  stages.push({
    name: 'Detecting conflicts',
    status: conflictCount > 0 ? 'warning' : 'done',
    detail: conflictCount > 0
      ? `${conflictCount} conflicting attribute(s) — both source values preserved for human review`
      : 'No cross-source disagreements detected',
  })

  // ── 8. Validate attributes ───────────────────────────────────────────────
  stages.push({
    name: 'Validating attributes',
    status: unknownCount > 0 ? 'warning' : 'done',
    detail: `${valued.filter(a => a.status === 'Verified').length} verified · ${valued.filter(a => a.status !== 'Verified').length} inferred/needs review · ${unknownCount} unknown`,
  })

  // ── 9. Calculate confidence ───────────────────────────────────────────────
  const meanConfidence = valued.length > 0 ? valued.reduce((s, a) => s + a.confidence, 0) / valued.length : 0
  stages.push({
    name: 'Calculating confidence',
    status: valued.length > 0 ? 'done' : 'skipped',
    detail: `mean confidence ${(meanConfidence * 100).toFixed(0)}% across ${valued.length} populated attribute(s); document evidence outranks input derivation`,
  })

  // ── 10. Generate Product IQ ───────────────────────────────────────────────
  const iq = computeProductIq(attributes, { probedCount: probes.length })
  stages.push({
    name: 'Generating Product IQ',
    status: 'done',
    detail: `Product IQ ${iq.iqScore}/100 = 35% completeness + 30% confidence + 20% evidence coverage + 15% validation`,
  })

  const product: EnrichedProduct = {
    id: randomUUID(),
    ...row,
    manufacturerName,
    brandName,
    productName: classification.productName,
    category: {
      dept: classification.dept,
      class: classification.class,
      fine: classification.fine,
      classpath: classification.classpath,
    },
    attributes: attributes.sort(sortAttributes),
    iqScore: iq.iqScore,
    completeness: iq.completeness,
    confidence: iq.confidence,
    sourceCoverage: iq.sourceCoverage,
    validation: iq.validation,
    probedCount: probes.length,
    status: productStatusFromIq(iq),
    enrichedAt: new Date().toISOString(),
  }

  // ── 11. Prepare commerce-ready record ─────────────────────────────────────
  stages.push({
    name: 'Preparing commerce-ready record',
    status: 'done',
    detail: `${valued.length} evidence-backed value(s) mapped to the 252-column export contract; ${unknownCount} field(s) left honestly empty`,
  })

  return { product, stages }
}

/** Document + labeled-line evidence ranks above document patterns, above input. */
function candidateRank(c: EvidenceCandidate): number {
  const isDoc = c.evidence.sourceKind !== 'InputRecord'
  return (isDoc ? 2 : 0) + (c.via === 'labeled-line' ? 0.5 : 0) + (c.evidence.relevanceScore ?? 0) * 0.1
}

function candidateConfidence(c: EvidenceCandidate): number {
  const isDoc = c.evidence.sourceKind !== 'InputRecord'
  const base = isDoc ? (c.via === 'labeled-line' ? 0.92 : 0.82) : 0.58
  const rel = isDoc ? 0.85 + 0.15 * (c.evidence.relevanceScore ?? 0) : 1
  return round2(Math.min(0.99, base * rel))
}

function pickCompeting(cands: EvidenceCandidate[], attributeName: string): Evidence[] {
  // keep the strongest document-side and input-side evidence when they disagree
  const doc = cands.filter(c => c.evidence.sourceKind !== 'InputRecord')
  const input = cands.filter(c => c.evidence.sourceKind === 'InputRecord')
  let chosen: EvidenceCandidate[]
  if (doc.length > 0 && input.length > 0) {
    chosen = [doc.reduce((a, b) => (candidateRank(b) > candidateRank(a) ? b : a)), input[0]]
  } else {
    chosen = cands.slice(0, 2)
  }
  return chosen.map(c => ({ id: `ev-${randomUUID()}`, attributeName, ...c.evidence }))
}

function sortAttributes(a: ProductAttribute, b: ProductAttribute): number {
  const order = { Verified: 0, 'Needs Review': 1, Conflicting: 2, Unknown: 3 } as const
  const s = order[a.status] - order[b.status]
  return s !== 0 ? s : a.attribute.localeCompare(b.attribute)
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
