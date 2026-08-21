import { NextResponse } from 'next/server'
import { validateAgainstContract } from '@/lib/unihack/schema'
import { parseCsv } from '@/lib/csv'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * Validate a produced CSV against the UniHack contract.
 * Accepts multipart file upload or validates the latest export via ?latest=1.
 * Reports missing/extra headers, order, row count — never fabricates values
 * to make validation pass.
 */
export async function POST(req: Request) {
  try {
    let text: string | null = null

    const contentType = req.headers.get('content-type') ?? ''
    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData()
      const file = form.get('file')
      if (file instanceof File) text = await file.text()
    } else if (contentType.includes('application/json')) {
      const body = await req.json().catch(() => ({}))
      if (body?.csv) text = String(body.csv)
    }

    if (text == null) {
      return NextResponse.json({ error: 'Provide a multipart "file" or JSON {csv}' }, { status: 400 })
    }

    const grid = parseCsv(text)
    if (grid.length === 0) return NextResponse.json({ error: 'CSV is empty' }, { status: 400 })

    const report = await validateAgainstContract(grid[0].map(h => h.trim()))
    return NextResponse.json({
      ...report,
      dataRowCount: Math.max(0, grid.length - 1),
      emptyRequiredFields: countEmptyTriplets(grid),
    })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Validation failed' },
      { status: 500 },
    )
  }
}

function countEmptyTriplets(grid: string[][]): number {
  // how many ATTRIBUTE_VALUE cells are empty across data rows (informational)
  const header = grid[0]
  const valueCols: number[] = []
  header.forEach((h, i) => {
    if (/^ATTRIBUTE_VALUE\s+\d+$/.test(h.trim())) valueCols.push(i)
  })
  let empty = 0
  for (const row of grid.slice(1)) {
    for (const c of valueCols) if (!row[c]) empty++
  }
  return empty
}
