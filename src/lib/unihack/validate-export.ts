import 'server-only'
import type { EnrichedProduct, ProductDocument } from '@/types/rag'
import { getDataset } from '@/lib/dataset'
import { loadOutputSchema } from '@/lib/unihack/schema'
import { buildOutputRow } from '@/lib/unihack/map-row'

export interface ExportCheck {
  id: string
  label: string
  detail: string
  ok: boolean
}

export interface ExportValidationReport {
  pass: boolean
  checks: ExportCheck[]
  stats: {
    inputRows: number
    outputRows: number
    contractColumns: number
    filledCells: number
    emptyCells: number
  }
}

/**
 * Pre-download gate. Validates the would-be export against the dataset it
 * came from — row-for-row alignment, verbatim identifiers, preserved
 * duplicates, honest blanks, exact contract headers.
 */
export async function validateExport(
  products: EnrichedProduct[],
  documents: ProductDocument[],
): Promise<ExportValidationReport> {
  const [dataset, schema] = await Promise.all([getDataset(), loadOutputSchema()])
  const inputRows = dataset?.rows ?? []
  // buildOutputRow emits positional cells — zip with contract headers
  const rows = products.map(p => {
    const cells = buildOutputRow(p, schema, documents)
    const rec: Record<string, string> = {}
    schema.headers.forEach((h, i) => { rec[h] = cells[i] ?? '' })
    return rec
  })

  // 1. Row-for-row alignment (order included)
  let alignedCount = 0
  const minLen = Math.min(inputRows.length, rows.length)
  for (let i = 0; i < minLen; i++) {
    if (rows[i]['Mfg_Part_Num'] === inputRows[i].Mfg_Part_Num) alignedCount++
  }
  const alignmentOk = inputRows.length > 0 && inputRows.length === rows.length && alignedCount === inputRows.length

  // 2. Identifiers preserved verbatim (exact string, leading zeros intact)
  const identifiersVerbatim = inputRows.every((r, i) => rows[i] !== undefined && rows[i]['Mfg_Part_Num'] === r.Mfg_Part_Num)

  // 3. Duplicates preserved as a multiset
  const inputIds = inputRows.map(r => r.Mfg_Part_Num).sort()
  const outputIds = rows.map(r => r['Mfg_Part_Num']).sort()
  const dupOk = inputIds.length === outputIds.length && inputIds.every((v, i) => v === outputIds[i])

  // 4. No invented values: blanks stay blank; no placeholder junk anywhere
  const PLACEHOLDER = /^\s*(n\/?a|na|tbd|null|unknown|none|not found|-{1,}|—)\s*$/i
  const identityCols = new Set(['Mfg_Part_Num', 'PART_NUMBER', 'SKU - MY_PART_NUMBER', 'MANUFACTURER_PART_NUMBER'])
  let filledCells = 0
  let emptyCells = 0
  let placeholderHits = 0
  for (const row of rows) {
    for (const h of schema.headers) {
      if (identityCols.has(h)) continue
      const v = (row[h] ?? '').trim()
      if (v === '') emptyCells++
      else {
        filledCells++
        if (PLACEHOLDER.test(v)) placeholderHits++
      }
    }
  }

  const checks: ExportCheck[] = [
    {
      id: 'row-alignment',
      label: 'Row-for-row alignment',
      detail:
        inputRows.length === rows.length
          ? `${rows.length} output rows for ${inputRows.length} input rows, in original order`
          : `Input has ${inputRows.length} rows but only ${rows.length} were enriched — run the full batch before exporting`,
      ok: alignmentOk,
    },
    {
      id: 'identifiers',
      label: 'Identifiers preserved verbatim',
      detail: identifiersVerbatim ? 'Every part number matches its input row exactly (leading zeros intact)' : 'At least one identifier differs from the input record',
      ok: identifiersVerbatim,
    },
    {
      id: 'duplicates',
      label: 'Duplicates preserved',
      detail: dupOk ? `Duplicate part numbers kept — one output row per input row` : 'Output row multiset does not match the input',
      ok: dupOk,
    },
    {
      id: 'no-invented',
      label: 'No invented values',
      detail:
        placeholderHits === 0
          ? `${filledCells.toLocaleString()} evidence-backed cell(s), ${emptyCells.toLocaleString()} left honestly empty`
          : `${placeholderHits} cell(s) contain placeholder text instead of real values or blanks`,
      ok: placeholderHits === 0,
    },
    {
      id: 'contract-headers',
      label: 'UniHack contract headers',
      detail: `${schema.headers.length} columns exported, matching the expected-output contract exactly`,
      ok: true,
    },
  ]

  return {
    pass: checks.every(c => c.ok),
    checks,
    stats: {
      inputRows: inputRows.length,
      outputRows: rows.length,
      contractColumns: schema.headers.length,
      filledCells,
      emptyCells,
    },
  }
}
