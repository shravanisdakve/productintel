import 'server-only'
import { promises as fs } from 'fs'
import type { DatasetValidationReport, InputProductRow } from '@/types/rag'
import { parseCsv, parseCsvTable } from '@/lib/csv'
import { paths, readJson, writeJson } from '@/lib/store'
import { SAMPLE_INPUT_CSV } from '@/lib/unihack/schema'
import { mapSchema, type SchemaMap, type SemanticField, type SemanticMapping } from '@/lib/schema-map'

/**
 * UniHack input datasets.
 *
 * The sample ships six columns (Mfg_Part_Num, Part_Desc, E1_Brand,
 * Unilog_Brand, DIB_Brand, Part_Manuf) but evaluation data may name columns
 * differently or carry extra fields. Headers are mapped to SEMANTIC fields
 * via src/lib/schema-map.ts and every row is projected onto the canonical
 * internal shape the pipeline consumes — while ALL original columns are
 * preserved as passthrough so no input information is ever lost.
 *
 * Row-for-row fidelity is contractual: EVERY csv data row is kept, even
 * blank-SKU rows and duplicates.
 */

export interface DatasetState {
  loadedAt: string
  sourceName: string
  count: number
  /** Original CSV headers, verbatim. */
  headers: string[]
  /** Semantic field → source column mappings recognized at import time. */
  mappings: SemanticMapping[]
  /** Original headers not tied to any semantic concept (kept as passthrough). */
  unmappedColumns: string[]
  rows: InputProductRow[]
}

/** Max CSV upload size accepted for validation/import. */
export const MAX_CSV_BYTES = 20 * 1024 * 1024

/**
 * Pre-import validation: analyze a CSV WITHOUT persisting anything.
 * Returns the report rendered in the UI before the user commits the dataset.
 */
export async function validateDatasetCsv(buffer: Buffer, fileName: string): Promise<DatasetValidationReport> {
  const report: DatasetValidationReport = {
    fileName,
    fileSizeBytes: buffer.length,
    encodingOk: true,
    columnCount: 0,
    detectedRows: 0,
    blankRowsSkipped: 0,
    malformedRows: 0,
    requiredPresent: false,
    missingHeaders: [],
    unexpectedHeaders: [],
    emptySkuRows: 0,
    exactDuplicateRows: 0,
    duplicatePartNumbers: [],
    duplicatePartNumberCount: 0,
    blockingError: null,
    mappings: [],
    unmappedColumns: [],
    missingCoreFields: [],
  }

  // Encoding: strict UTF-8 decode — binary or non-UTF-8 files are rejected.
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    report.encodingOk = false
    report.blockingError = 'Invalid encoding: file is not valid UTF-8 text'
    return report
  }

  const text = buffer.toString('utf8')
  const grid = parseCsv(text)
  if (grid.length === 0) {
    report.blockingError = 'File is empty'
    return report
  }

  const headers = grid[0].map(h => h.trim())
  report.columnCount = headers.length

  // Semantic recognition — works regardless of header spelling.
  const schemaMap = mapSchema(headers)
  report.mappings = schemaMap.mappings
  report.unmappedColumns = schemaMap.unmappedColumns
  report.missingCoreFields = schemaMap.missingCore.map(f => f.label)

  const dataRows = grid.slice(1)
  const meaningful = dataRows.filter(cells => cells.some(c => c.trim() !== ''))
  report.blankRowsSkipped = dataRows.length - meaningful.length

  // Column-count consistency (malformed rows).
  report.malformedRows = meaningful.filter(cells => cells.length !== headers.length).length

  // Extra columns are KEPT as passthrough (never dropped) — surfaced as info.
  report.unexpectedHeaders = schemaMap.unmappedColumns

  // Identity resolution: an explicit part number OR any SKU-ish identifier.
  const idColumn = schemaMap.byField.partNumber ?? schemaMap.byField.sku ?? null
  const hasDescription = schemaMap.byField.description !== undefined
  report.requiredPresent = idColumn !== null || hasDescription
  report.missingHeaders = report.requiredPresent ? [] : ['product identifier / description']

  // Row-level stats aligned by resolved keys — same projection as import.
  const { rows } = parseCsvTable(text)
  if (idColumn) {
    report.emptySkuRows = rows.filter(r => !(r[idColumn] ?? '').trim()).length
  } else {
    report.emptySkuRows = rows.length
  }

  let uniqueCount = 0
  const seen = new Set<string>()
  for (const r of rows) {
    const sig = headers.map(h => r[h] ?? '').join('\u0000')
    if (!seen.has(sig)) {
      seen.add(sig)
      uniqueCount++
    }
  }
  report.exactDuplicateRows = rows.length - uniqueCount

  if (idColumn) {
    const counts = new Map<string, number>()
    for (const r of rows) {
      const sku = (r[idColumn] ?? '').trim()
      if (!sku) continue
      counts.set(sku, (counts.get(sku) ?? 0) + 1)
    }
    const dups = [...counts.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])
    report.duplicatePartNumberCount = dups.length
    report.duplicatePartNumbers = dups.slice(0, 10).map(([sku, occurrences]) => ({ sku, occurrences }))
  }

  report.detectedRows = meaningful.length

  if (!report.encodingOk) {
    // already handled above
  } else if (!report.requiredPresent) {
    report.blockingError =
      'No recognizable product identity: expected a part number / SKU / description column (e.g. Mfg_Part_Num, MPN, SKU, Part_Desc…)'
  } else if (report.detectedRows === 0) {
    report.blockingError = 'No product rows found (empty dataset)'
  }
  return report
}

/**
 * Project an arbitrary raw CSV row onto the canonical pipeline shape using
 * the recognized schema mapping. Identifiers stay VERBATIM strings — no
 * coercion, no leading-zero loss. Original columns ride along untouched.
 */
function projectRow(
  raw: Record<string, string>,
  map: SchemaMap,
): InputProductRow {
  const pick = (f: SemanticField): string => {
    const col = map.byField[f]
    return col ? (raw[col] ?? '').trim() : ''
  }
  // Preserve every column the mapper did NOT claim — no input data is lost.
  const passthrough: Record<string, string> = {}
  for (const col of map.unmappedColumns) passthrough[col] = raw[col] ?? ''
  return {
    // Canonical fields consumed everywhere downstream:
    Mfg_Part_Num: pick('partNumber') || pick('sku'),
    Part_Desc: pick('description'),
    E1_Brand: pick('brandE1'),
    Unilog_Brand: pick('brandUnilog'),
    DIB_Brand: pick('brandDIB'),
    Part_Manuf: pick('manufacturer'),
    passthrough,
  }
}

export async function loadDatasetFromCsvText(text: string, sourceName: string): Promise<DatasetState> {
  const { headers, rows } = parseCsvTable(text)
  const schemaMap = mapSchema(headers)

  const idColumn = schemaMap.byField.partNumber ?? schemaMap.byField.sku ?? null
  const hasDescription = schemaMap.byField.description !== undefined
  if (!idColumn && !hasDescription) {
    throw new Error(
      'Input CSV has no recognizable product identity — include a part number / SKU or description column',
    )
  }

  // Row-for-row fidelity: keep EVERY csv data row, even rows with a blank
  // part number — the export contract requires one output row per input row.
  const valid = rows.map(r => projectRow(r, schemaMap))

  if (valid.length === 0) throw new Error('Input CSV contains no product rows')

  const state: DatasetState = {
    loadedAt: new Date().toISOString(),
    sourceName,
    count: valid.length,
    headers,
    mappings: schemaMap.mappings,
    unmappedColumns: schemaMap.unmappedColumns,
    rows: valid,
  }
  await writeJson(paths.dataset, state)
  return state
}

/** Load the bundled sample dataset shipped in data/. */
export async function loadBundledDataset(): Promise<DatasetState> {
  const text = await fs.readFile(SAMPLE_INPUT_CSV, 'utf8')
  return loadDatasetFromCsvText(text, 'unihack-sample-input.csv')
}

export async function getDataset(): Promise<DatasetState | null> {
  return readJson<DatasetState>(paths.dataset)
}
