import 'server-only'
import { promises as fs } from 'fs'
import type { InputProductRow } from '@/types/rag'
import { parseCsvTable } from '@/lib/csv'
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

export async function loadDatasetFromCsvText(text: string, sourceName: string): Promise<DatasetState> {
  const { headers, rows } = parseCsvTable(text)
  const required = ['Mfg_Part_Num', 'Part_Desc', 'E1_Brand', 'Unilog_Brand', 'DIB_Brand', 'Part_Manuf']
  const missing = required.filter(h => !headers.includes(h))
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
