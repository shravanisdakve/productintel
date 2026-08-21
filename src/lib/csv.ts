/**
 * Dependency-free RFC 4180 CSV parser/serializer.
 * Handles quoted fields, embedded commas/quotes/newlines, CRLF and BOM.
 */

export function parseCsv(text: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1) // strip BOM

  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let i = 0

  while (i < text.length) {
    const c = text[i]

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      field += c
      i++
      continue
    }

    if (c === '"') {
      inQuotes = true
      i++
      continue
    }
    if (c === ',') {
      row.push(field)
      field = ''
      i++
      continue
    }
    if (c === '\r') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      i++
      if (text[i] === '\n') i++
      continue
    }
    if (c === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      i++
      continue
    }
    field += c
    i++
  }

  // final field/row (handles files without trailing newline)
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows
}

export interface CsvTable {
  headers: string[]
  rows: Record<string, string>[]
}

/** Parse CSV text into header + object rows. */
export function parseCsvTable(text: string): CsvTable {
  const grid = parseCsv(text)
  if (grid.length === 0) return { headers: [], rows: [] }
  const headers = grid[0].map(h => h.trim())
  const rows = grid.slice(1).map(cells => {
    const obj: Record<string, string> = {}
    headers.forEach((h, idx) => {
      obj[h] = cells[idx] ?? ''
    })
    return obj
  })
  return { headers, rows }
}

export function serializeCsvRow(cells: string[]): string {
  return cells
    .map(cell => {
      if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`
      return cell
    })
    .join(',')
}

export function serializeCsv(headers: string[], rows: string[][]): string {
  const lines = [serializeCsvRow(headers), ...rows.map(serializeCsvRow)]
  return lines.join('\r\n') + '\r\n'
}
