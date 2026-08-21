import type { EnrichedProduct, ProductAttribute } from '@/types/rag'

/**
 * Product IQ — computed from real enrichment state. No static values.
 *
 *   completeness  share of probed specs that actually produced a value
 *   confidence    mean per-attribute confidence (document evidence scores
 *                 higher than input-record derivation)
 *   coverage      share of attributes backed by an uploaded document
 *   validation    penalizes conflicts and low-confidence attributes
 */

export interface IqComponents {
  iqScore: number
  completeness: number
  confidence: number
  sourceCoverage: number
  validation: number
}

export function computeProductIq(
  attributes: ProductAttribute[],
  opts: { probedCount: number },
): IqComponents {
  const valued = attributes.filter(a => a.value !== null && a.status !== 'Unknown')
  const docBacked = valued.filter(a => a.origin === 'document')

  const totalSlots = Math.max(valued.length + Math.max(opts.probedCount - valued.length, 0), 1)
  const completeness = Math.min(1, valued.length / totalSlots)

  const confidence =
    valued.length === 0
      ? 0
      : valued.reduce((sum, a) => sum + a.confidence, 0) / valued.length

  const sourceCoverage = valued.length === 0 ? 0 : docBacked.length / valued.length

  const conflicts = attributes.filter(a => a.status === 'Conflicting').length
  const lowConfidence = valued.filter(a => a.confidence < 0.6).length
  const penalty = valued.length === 0 ? 1 : (conflicts * 0.15 + lowConfidence * 0.05) / valued.length
  const validation = Math.max(0, 1 - penalty)

  const iqScore = Math.round(
    100 * (0.35 * completeness + 0.3 * confidence + 0.2 * sourceCoverage + 0.15 * validation),
  )

  return {
    iqScore,
    completeness: round(completeness),
    confidence: round(confidence),
    sourceCoverage: round(sourceCoverage),
    validation: round(validation),
  }
}

export function productStatusFromIq(iq: IqComponents): EnrichedProduct['status'] {
  if (iq.completeness === 0) return 'Investigate'
  if (iq.validation < 0.9 || iq.confidence < 0.6) return 'Needs review'
  return 'Validated'
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000
}
