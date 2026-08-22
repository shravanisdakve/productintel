import 'server-only'
import type { EnrichedProduct } from '@/types/rag'
import { paths, readJson, writeJson } from '@/lib/store'
import { computeProductIq, productStatusFromIq } from '@/lib/enrich/iq'

/**
 * Human-in-the-loop attribute decisions (Evidence Inspector + Validation
 * Queue actions), persisted independently of enrichment runs so they
 * survive re-runs. Applied whenever products are read, and the affected
 * Product IQ is recomputed from the updated attributes — never faked.
 *
 * Keyed by `SKU|attribute` (case-insensitive): duplicate input rows share
 * the same logical record, so a decision applies to each occurrence.
 */

export type DecisionAction = 'accept' | 'edit' | 'unknown' | 'flag' | 'reset'

interface StoredDecision {
  action: 'accepted' | 'edited' | 'unknown' | 'flagged'
  value?: string
  /** Value before the decision — kept for auditability / undo context. */
  previousValue?: string | null
  at: string
}

type DecisionMap = Record<string, StoredDecision>

export function attrDecisionKey(sku: string, attribute: string): string {
  return `${sku.trim().toUpperCase()}|${attribute.trim().toLowerCase()}`
}

export async function readDecisions(): Promise<DecisionMap> {
  return (await readJson<DecisionMap>(paths.decisions)) ?? {}
}

export async function recordDecision(
  sku: string,
  attribute: string,
  action: DecisionAction,
  value?: string,
  previousValue?: string | null,
): Promise<void> {
  const decisions = await readDecisions()
  const key = attrDecisionKey(sku, attribute)
  if (action === 'reset') {
    delete decisions[key]
  } else {
    decisions[key] = {
      action: action === 'accept' ? 'accepted' : action === 'edit' ? 'edited' : action === 'unknown' ? 'unknown' : 'flagged',
      ...(action === 'edit' && value !== undefined ? { value } : {}),
      ...(previousValue !== undefined ? { previousValue } : {}),
      at: new Date().toISOString(),
    }
  }
  await writeJson(paths.decisions, decisions)
}

/**
 * Apply every stored decision to a set of enriched products and recompute
 * the affected Product IQ factors. Returns NEW product objects — inputs are
 * never mutated.
 */
export async function applyAttributeDecisions(products: EnrichedProduct[]): Promise<EnrichedProduct[]> {
  if (products.length === 0) return products
  const decisions = await readDecisions()
  const keys = Object.keys(decisions)
  if (keys.length === 0) return products

  return products.map(product => {
    let changed = false
    const attributes = product.attributes.map(attr => {
      const d = decisions[attrDecisionKey(product.Mfg_Part_Num, attr.attribute)]
      if (!d) return attr
      changed = true
      switch (d.action) {
        case 'accepted':
          return { ...attr, decision: { action: 'accepted' as const, at: d.at } }
        case 'flagged':
          return { ...attr, decision: { action: 'flagged' as const, at: d.at } }
        case 'edited':
          return {
            ...attr,
            value: d.value ?? attr.value,
            decision: { action: 'edited' as const, value: d.value, at: d.at },
          }
        case 'unknown':
          return {
            ...attr,
            value: null,
            unit: null,
            confidence: 0,
            status: 'Unknown' as const,
            evidenceSnippet: null,
            page: null,
            relevanceScore: null,
            competingEvidence: undefined,
            decision: {
              action: 'unknown' as const,
              ...(d.previousValue ? { value: d.previousValue } : {}),
              at: d.at,
            },
          }
      }
    })

    if (!changed) return product

    const iq = computeProductIq(attributes, { probedCount: product.probedCount ?? attributes.length })
    return {
      ...product,
      attributes,
      iqScore: iq.iqScore,
      completeness: iq.completeness,
      confidence: iq.confidence,
      sourceCoverage: iq.sourceCoverage,
      validation: iq.validation,
      status: productStatusFromIq(iq),
    }
  })
}
