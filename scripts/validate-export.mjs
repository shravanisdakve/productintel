#!/usr/bin/env node
/**
 * UniHack output validator.
 *
 * Validates a produced CSV against the official contract header row in
 * data/unihack-expected-output.csv. Reports:
 *   - missing headers
 *   - extra headers
 *   - column order mismatches
 *   - row count
 *   - empty ATTRIBUTE_VALUE cells (informational)
 *
 * Usage:
 *   node scripts/validate-export.mjs <path-to-produced.csv>
 *   node scripts/validate-export.mjs                # validates http://localhost:3000/api/export
 */

import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const CONTRACT = resolve(process.cwd(), 'data', 'unihack-expected-output.csv')

function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue }
        inQuotes = false; i++; continue
      }
      field += c; i++; continue
    }
    if (c === '"') { inQuotes = true; i++; continue }
    if (c === ',') { row.push(field); field = ''; i++; continue }
    if (c === '\r') { row.push(field); rows.push(row); row = []; field = ''; i++; if (text[i] === '\n') i++; continue }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue }
    field += c; i++
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row) }
  return rows
}

async function getProducedCsv() {
  const argPath = process.argv[2]
  if (argPath) {
    const p = resolve(argPath)
    if (!existsSync(p)) {
      console.error(`✗ File not found: ${p}`)
      process.exit(2)
    }
    return { csv: readFileSync(p, 'utf8'), source: p }
  }
  const base = process.env.APP_URL ?? 'http://localhost:3000'
  console.log(`Fetching ${base}/api/export …`)
  const res = await fetch(`${base}/api/export`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    console.error(`✗ Export failed (${res.status}): ${body.error ?? res.statusText}`)
    process.exit(2)
  }
  return { csv: await res.text(), source: `${base}/api/export` }
}

const { csv, source } = await getProducedCsv()
const grid = parseCsv(csv)
if (grid.length === 0) {
  console.error('✗ Produced CSV is empty')
  process.exit(1)
}

const contractHeaders = parseCsv(readFileSync(CONTRACT, 'utf8'))[0].map(h => h.trim())
const producedHeaders = grid[0].map(h => h.trim())

const contractSet = new Set(contractHeaders)
const producedSet = new Set(producedHeaders)

const missing = contractHeaders.filter(h => !producedSet.has(h))
const extra = producedHeaders.filter(h => !contractSet.has(h))

let orderMismatch = null
if (missing.length === 0 && extra.length === 0) {
  for (let i = 0; i < contractHeaders.length; i++) {
    if (producedHeaders[i] !== contractHeaders[i]) {
      orderMismatch = { index: i, expected: contractHeaders[i], got: producedHeaders[i] }
      break
    }
  }
}

const valueCols = []
contractHeaders.forEach((h, i) => {
  if (/^ATTRIBUTE_VALUE\s+\d+$/.test(h)) valueCols.push(producedHeaders.indexOf(h))
})
let emptyValues = 0
let filledValues = 0
for (const row of grid.slice(1)) {
  for (const c of valueCols) {
    if (!row[c]) emptyValues++
    else filledValues++
  }
}

console.log('──────────────────────────────────────────────')
console.log('UniHack Output Validation')
console.log(`  produced : ${source}`)
console.log(`  contract : ${resolve(process.cwd(), 'data/unihack-expected-output.csv')}`)
console.log('──────────────────────────────────────────────')
console.log(`  header count     : ${producedHeaders.length} (expected ${contractHeaders.length})`)
console.log(`  data rows        : ${grid.length - 1}`)
console.log(`  missing headers  : ${missing.length}${missing.length ? ' → ' + missing.slice(0, 5).join(', ') + (missing.length > 5 ? ' …' : '') : ''}`)
console.log(`  extra headers    : ${extra.length}${extra.length ? ' → ' + extra.slice(0, 5).join(', ') + (extra.length > 5 ? ' …' : '') : ''}`)
console.log(`  column order     : ${orderMismatch ? `MISMATCH at ${orderMismatch.index} (expected "${orderMismatch.expected}", got "${orderMismatch.got}")` : 'exact match'}`)
console.log(`  attribute values : ${filledValues} populated · ${emptyValues} empty (honest unknowns)`)

const pass =
  producedHeaders.length === contractHeaders.length &&
  missing.length === 0 &&
  extra.length === 0 &&
  !orderMismatch

console.log('──────────────────────────────────────────────')
console.log(pass ? '✓ PASS — output matches the 252-column contract exactly' : '✗ FAIL — see report above')
process.exit(pass ? 0 : 1)
