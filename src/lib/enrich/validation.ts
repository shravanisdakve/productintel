import type { EnrichedProduct, ValidationIssue } from '@/types/rag'

/**
 * Human-in-the-loop validation queue generation.
 * Issues are derived from actual enrichment state — never fabricated.
 */

export function generateValidationIssues(products: EnrichedProduct[]): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  // Duplicate input rows share a SKU, so they produce identical stable issue
  // IDs — dedupe so the queue shows one entry per logical issue.
  const seen = new Set<string>()
  const push = (issue: ValidationIssue) => {
    if (!seen.has(issue.id)) {
      seen.add(issue.id)
      issues.push(issue)
    }
  }

  for (const product of products) {
    // Stable key: survives re-enrichment runs (product UUIDs do not), so
    // recorded human decisions keep applying to the same logical issue.
    const skuKey = slug(product.Mfg_Part_Num) || 'blank-sku'
    for (const attr of product.attributes) {
      // Human decisions resolve issues: accepted/edited attributes stop
      // surfacing as conflicts, unverified values, or low-confidence hits.
      const decided = attr.decision?.action
      const resolved = decided === 'accepted' || decided === 'edited'
      if (attr.status === 'Conflicting' && !resolved && attr.competingEvidence && attr.competingEvidence.length >= 2) {
        const [a, b] = attr.competingEvidence
        const aDoc = a.sourceKind !== 'InputRecord'
        const bDoc = b.sourceKind !== 'InputRecord'
        let recommendation: string
        if (aDoc && !bDoc) recommendation = formatEvidenceValue(a)
        else if (bDoc && !aDoc) recommendation = formatEvidenceValue(b)
        else recommendation = `${formatEvidenceValue(a)} or ${formatEvidenceValue(b)} — needs human decision`
        push({
          id: `iss-${skuKey}-${slug(attr.attribute)}-conflict`,
          type: 'Attribute conflict',
          sku: product.Mfg_Part_Num,
          product: product.Part_Desc || product.Mfg_Part_Num,
          attribute: attr.attribute,
          sourceAValue: formatEvidenceValue(a),
          sourceBValue: formatEvidenceValue(b),
          recommendation,
          reasoning:
            aDoc || bDoc
              ? 'Sources disagree on this value. Document evidence carries higher authority than the input record; both values are preserved until human review.'
              : 'Two differing measurements were extracted from this sparse record and cannot be disambiguated without a source document. Both values are preserved until human review.',
          confidence: attr.confidence,
          severity: 'high',
          status: 'open',
          evidence: attr.competingEvidence,
        })
      } else if (attr.decision?.action === 'flagged') {
        push({
          id: `iss-${skuKey}-${slug(attr.attribute)}-flag`,
          type: 'Reviewer flag',
          sku: product.Mfg_Part_Num,
          product: product.Part_Desc || product.Mfg_Part_Num,
          attribute: attr.attribute,
          sourceAValue: `${attr.value ?? ''}${attr.unit ? ` ${attr.unit}` : ''}`,
          sourceBValue: '—',
          recommendation: 'Resolve the flag: verify against a source document, edit, or mark Unknown.',
          reasoning: 'A reviewer flagged this attribute while inspecting its evidence trail.',
          confidence: attr.confidence,
          severity: 'medium',
          status: 'open',
        })
      } else if (!resolved && attr.value !== null && attr.origin === 'input') {
        push({
          id: `iss-${skuKey}-${slug(attr.attribute)}-unverified`,
          type: 'Unverified value',
          sku: product.Mfg_Part_Num,
          product: product.Part_Desc || product.Mfg_Part_Num,
          attribute: attr.attribute,
          sourceAValue: `${attr.value}${attr.unit ? ` ${attr.unit}` : ''}`,
          sourceBValue: '—',
          recommendation: `${attr.value}${attr.unit ? ` ${attr.unit}` : ''}`,
          reasoning:
            'Value was derived from the sparse input record only. Upload the manufacturer datasheet to verify it against document evidence.',
          confidence: attr.confidence,
          severity: 'low',
          status: 'open',
        })
      } else if (!resolved && attr.value !== null && attr.confidence < 0.6) {
        push({
          id: `iss-${skuKey}-${slug(attr.attribute)}-lowconf`,
          type: 'Low confidence',
          sku: product.Mfg_Part_Num,
          product: product.Part_Desc || product.Mfg_Part_Num,
          attribute: attr.attribute,
          sourceAValue: `${attr.value}${attr.unit ? ` ${attr.unit}` : ''}`,
          sourceBValue: '—',
          recommendation: `Keep with review (confidence ${(attr.confidence * 100).toFixed(0)}%)`,
          reasoning: 'Retrieval relevance for this attribute was low; verify against the source document.',
          confidence: attr.confidence,
          severity: 'medium',
          status: 'open',
        })
      }
    }

    // Potential product mismatch: no document mentions this SKU
    if (product.sourceCoverage === 0 && product.attributes.some(a => a.value !== null)) {
      push({
        id: `iss-${skuKey}-mismatch`,
        type: 'Potential product mismatch',
        sku: product.Mfg_Part_Num,
        product: product.Part_Desc || product.Mfg_Part_Num,
        attribute: 'Source coverage',
        sourceAValue: 'No indexed document references this SKU',
        sourceBValue: '—',
        recommendation: 'Upload the manufacturer datasheet for this part number',
        reasoning:
          'Every populated attribute came from the input record. Without a document, enrichment cannot be verified.',
        confidence: 0.99,
        severity: 'medium',
        status: 'open',
      })
    }
  }

  return issues
}

function formatEvidenceValue(e: { extractedValue?: string | null; extractedUnit?: string | null; sourceName?: string }): string {
  const val = e.extractedValue ?? '?'
  return `${val}${e.extractedUnit ? ` ${e.extractedUnit}` : ''} (${e.sourceName})`
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}
