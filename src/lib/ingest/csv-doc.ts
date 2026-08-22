import 'server-only'
import { parseCsvTable } from '@/lib/csv'

/**
 * CSV document ingestion — datasheets and catalogs frequently arrive as
 * spreadsheets rather than PDFs. Each data row is serialized into
 * `Header: value` labeled lines, which is exactly the shape the labeled-line
 * extractor already consumes, so CSV evidence flows through the same
 * retrieval/extraction pipeline with zero special-casing downstream.
 *
 * Rows are grouped into synthetic "pages" (ROWS_PER_PAGE rows each) so page
 * numbers stay truthful and bounded — a chunk's page means "rows in this
 * range", never a flattened blob.
 */

export interface CsvExtraction {
  pageCount: number
  pages: string[]
}

const ROWS_PER_PAGE = 50

export async function extractCsvPages(buffer: Buffer): Promise<CsvExtraction> {
  // Strip UTF-8 BOM — Excel exports include it and it corrupts the first header.
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '')
  const { headers, rows } = parseCsvTable(text)

  const usableHeaders = headers.filter(h => h.trim() !== '')
  if (usableHeaders.length === 0) throw new Error('CSV has no readable header row')

  // Skip fully blank lines (trailing newlines, spreadsheet artifacts).
  const dataRows = rows.filter(r => Object.values(r).some(v => (v ?? '').trim() !== ''))
  if (dataRows.length === 0) throw new Error('CSV contains no data rows')

  const pages: string[] = []
  for (let i = 0; i < dataRows.length; i += ROWS_PER_PAGE) {
    const slice = dataRows.slice(i, i + ROWS_PER_PAGE)
    pages.push(
      slice
        .map(r =>
          usableHeaders
            .map(h => `${h}: ${(r[h] ?? '').trim()}`)
            // Drop lines with an empty value ("Header: ") — no invented evidence.
            .filter(line => !line.endsWith(': '))
            .join('\n'),
        )
        .filter(block => block.trim() !== '')
        .join('\n\n'),
    )
  }

  return { pageCount: pages.length, pages }
}
