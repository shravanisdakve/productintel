import 'server-only'
import { promises as fs } from 'fs'
import path from 'path'
import { parseCsv } from '@/lib/csv'

/**
 * UniHack output contract loader.
 *
 * The 252-column header row in data/unihack-expected-output.csv IS the
 * contract. Headers are read from that file at runtime — never hardcoded —
 * so the exporter always emits exactly the required columns in the exact
 * required order.
 */

export const EXPECTED_OUTPUT_CSV = path.join(process.cwd(), 'data', 'unihack-expected-output.csv')
export const SAMPLE_INPUT_CSV = path.join(process.cwd(), 'data', 'unihack-sample-input.csv')

export interface UniHackSchema {
  headers: string[]
  /** Indices of "ATTRIBUTE_LABEL n" headers, paired with their value/uom indices. */
  triplets: { labelIdx: number; valueIdx: number; uomIdx: number; n: number }[]
}

let cached: UniHackSchema | null = null

export async function loadOutputSchema(): Promise<UniHackSchema> {
  if (cached) return cached
  const text = await fs.readFile(EXPECTED_OUTPUT_CSV, 'utf8')
  const grid = parseCsv(text)
  if (grid.length === 0) throw new Error('Expected output CSV is empty')
  const headers = grid[0].map(h => h.trim())
  cached = { headers, triplets: findTriplets(headers) }
  return cached
}

export function findTriplets(headers: string[]): UniHackSchema['triplets'] {
  const triplets: UniHackSchema['triplets'] = []
  headers.forEach((h, idx) => {
    const m = /^ATTRIBUTE_LABEL\s+(\d+)$/.exec(h)
    if (!m) return
    const n = Number(m[1])
    const valueIdx = headers.indexOf(`ATTRIBUTE_VALUE ${n}`)
    const uomIdx = headers.indexOf(`ATTRIBUTE_UOM ${n}`)
    if (valueIdx === -1 || uomIdx === -1) {
      throw new Error(`Contract violation: ATTRIBUTE_LABEL ${n} has no matching VALUE/UOM column`)
    }
    triplets.push({ labelIdx: idx, valueIdx, uomIdx, n })
  })
  return triplets
}

export interface SchemaValidationReport {
  valid: boolean
  headerCount: number
  expectedCount: number
  missingHeaders: string[]
  extraHeaders: string[]
  tripletCount: number
  issues: string[]
}

/** Validate a produced CSV's headers against the contract file. */
export async function validateAgainstContract(producedHeaders: string[]): Promise<SchemaValidationReport> {
  const schema = await loadOutputSchema()
  const expected = schema.headers
  const expectedSet = new Set(expected)
  const producedSet = new Set(producedHeaders)

  const missingHeaders = expected.filter(h => !producedSet.has(h))
  const extraHeaders = producedHeaders.filter(h => !expectedSet.has(h))

  // order check (only meaningful when sets match)
  const issues: string[] = []
  if (missingHeaders.length === 0 && extraHeaders.length === 0) {
    for (let i = 0; i < expected.length; i++) {
      if (producedHeaders[i] !== expected[i]) {
        issues.push(`Column order mismatch at position ${i}: expected "${expected[i]}", got "${producedHeaders[i]}"`)
        break
      }
    }
  }

  return {
    valid:
      missingHeaders.length === 0 &&
      extraHeaders.length === 0 &&
      producedHeaders.length === expected.length &&
      issues.length === 0,
    headerCount: producedHeaders.length,
    expectedCount: expected.length,
    missingHeaders,
    extraHeaders,
    tripletCount: schema.triplets.length,
    issues,
  }
}
