import 'server-only'
import { promises as fs } from 'fs'
import type { DatasetValidationReport, InputProductRow } from '@/types/rag'
import { parseCsv, parseCsvTable } from '@/lib/csv'
import { paths, readJson, writeJson } from '@/lib/store'
import { SAMPLE_INPUT_CSV } from '@/lib/unihack/schema'

/**
 * UniHack input dataset: 6 columns (Mfg_Part_Num, Part_Desc, E1_Brand,
 * Unilog_Brand, DIB_Brand, Part_Manuf). Parsed once and persisted so batch
 * runs and the catalog read from a stable snapshot.
 */

export interface DatasetState {
  loadedAt: string
  sourceName: string
  count: number
  rows: InputProductRow[]
}

export const REQUIRED_INPUT_COLUMNS = ['Mfg_Part_Num', 'Part_Desc', 'E1_Brand', 'Unilog_Brand', 'DIB_Brand', 'Part_Manuf']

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

  const dataRows = grid.slice(1)
  const meaningful = dataRows.filter(cells => cells.some(c => c.trim() !== ''))
  report.blankRowsSkipped = dataRows.length - meaningful.length

  // Column-count consistency (malformed rows).
  report.malformedRows = meaningful.filter(cells => cells.length !== headers.length).length

  // Headers: required vs unexpected.
  report.missingHeaders = REQUIRED_INPUT_COLUMNS.filter(h => !headers.includes(h))
  report.requiredPresent = report.missingHeaders.length === 0
  report.unexpectedHeaders = headers.filter(h => h !== '' && !REQUIRED_INPUT_COLUMNS.includes(h))

  // Row-level stats (aligned by header name, same as import).
  const { rows } = parseCsvTable(text)
  const skuKey = rows.some(r => 'Mfg_Part_Num' in r) ? 'Mfg_Part_Num' : null
  if (skuKey) {
    report.emptySkuRows = rows.filter(r => !(r[skuKey] ?? '').trim()).length

    let uniqueCount = 0
    const seen = new Set<string>()
    for (const r of rows) {
      const sig = REQUIRED_INPUT_COLUMNS.map(c => r[c] ?? '').join('\u0000')
      if (!seen.has(sig)) {
        seen.add(sig)
        uniqueCount++
      }
    }
    report.exactDuplicateRows = rows.length - uniqueCount

    const counts = new Map<string, number>()
    for (const r of rows) {
      const sku = (r[skuKey] ?? '').trim()
      if (!sku) continue
      counts.set(sku, (counts.get(sku) ?? 0) + 1)
    }
    const dups = [...counts.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])
    report.duplicatePartNumberCount = dups.length
    report.duplicatePartNumbers = dups.slice(0, 10).map(([sku, occurrences]) => ({ sku, occurrences }))
  }

  report.detectedRows = meaningful.length

  if (!report.requiredPresent) {
    report.blockingError = `Missing required column(s): ${report.missingHeaders.join(', ')}`
  } else if (report.detectedRows === 0) {
    report.blockingError = 'No product rows found (empty dataset)'
  }
  return report
}

export async function loadDatasetFromCsvText(text: string, sourceName: string): Promise<DatasetState> {
  const { headers, rows } = parseCsvTable(text)
  const missing = REQUIRED_INPUT_COLUMNS.filter(h => !headers.includes(h))
  if (missing.length > 0) {
    throw new Error(`Input CSV is missing required column(s): ${missing.join(', ')}`)
  }

  // Row-for-row fidelity: keep EVERY csv data row, even rows with a blank
  // part number — the export contract requires one output row per input row.
  const valid = rows.map(r => ({
    Mfg_Part_Num: (r.Mfg_Part_Num ?? '').trim(),
    Part_Desc: (r.Part_Desc ?? '').trim(),
    E1_Brand: r.E1_Brand ?? '',
    Unilog_Brand: r.Unilog_Brand ?? '',
    DIB_Brand: r.DIB_Brand ?? '',
    Part_Manuf: r.Part_Manuf ?? '',
  }))

  if (valid.length === 0) throw new Error('Input CSV contains no product rows')

  const state: DatasetState = {
    loadedAt: new Date().toISOString(),
    sourceName,
    count: valid.length,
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
