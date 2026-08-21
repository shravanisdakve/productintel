#!/usr/bin/env node
/**
 * STRICT UniHack contract verification.
 *
 * Asserts, against the official files in data/:
 *   - exactly 252 output columns with exact header names and order
 *   - one output row per input row (row-for-row alignment, input order)
 *   - duplicate SKU rows preserved independently
 *   - blank SKU rows preserved
 *   - no worker-completion-order shuffling
 *   - URL columns are always empty (no fabricated URLs)
 *   - identity fields populated only from legitimate input data
 *   - attribute triplets remain dynamically paired (label ⇔ value)
 *
 * Usage: node scripts/verify-contract.mjs [produced.csv]
 *        (default: fetches a fresh export from $APP_URL, default localhost:3000)
 */

const BASE = process.env.APP_URL ?? 'http://localhost:3000'
const fs = await import('node:fs/promises')

function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  const rows = []
  let row = [], field = '', quoted = false, i = 0
  while (i < text.length) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue }
        quoted = false; i++; continue
      }
      field += c; i++; continue
    }
    if (c === '"') { quoted = true; i++; continue }
    if (c === ',') { row.push(field); field = ''; i++; continue }
    if (c === '\r' || c === '\n') {
      row.push(field); rows.push(row); row = []; field = ''; i++
      if (c === '\r' && text[i] === '\n') i++
      continue
    }
    field += c; i++
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row) }
  return rows
}

let failures = 0
function assert(cond, label, detail = '') {
  const mark = cond ? '✓' : '✗'
  console.log(`  [${mark}] ${label}${detail ? ` — ${detail}` : ''}`)
  if (!cond) failures++
}

const [producedArg] = process.argv.slice(2)

let producedText
if (producedArg) {
  producedText = await fs.readFile(producedArg, 'utf8')
} else {
  const res = await fetch(`${BASE}/api/export?download=1`)
  if (!res.ok) throw new Error(`export failed: ${res.status}`)
  producedText = await res.text()
}

const expected = parseCsv(await fs.readFile('data/unihack-expected-output.csv', 'utf8'))
const input = parseCsv(await fs.readFile('data/unihack-sample-input.csv', 'utf8'))
const produced = parseCsv(producedText)

const expH = expected[0], prodH = produced[0], inH = input[0]
const skuCol = inH.indexOf('Mfg_Part_Num')
const descCol = inH.indexOf('Part_Desc')
const iSku = prodH.indexOf('Mfg_Part_Num')
const iDesc = prodH.indexOf('Part_Desc')
const iPn = prodH.indexOf('PART_NUMBER')
const iMyPn = prodH.indexOf('SKU - MY_PART_NUMBER')

console.log('UniHack strict contract verification')
console.log('────────────────────────────────────')

// 1. header contract
assert(prodH.length === 252, 'exactly 252 columns', `got ${prodH.length}`)
assert(expH.length === 252, 'expected file has 252 columns')
assert(JSON.stringify(prodH) === JSON.stringify(expH), 'exact header names AND order')

// 2. row count + alignment
const inRows = input.slice(1)
assert(inRows.length === 1000, 'input has 1,000 rows', `got ${inRows.length}`)
assert(produced.length - 1 === inRows.length,
  'exactly one output row per input row', `${produced.length - 1} vs ${inRows.length}`)

let misaligned = 0
for (let i = 0; i < inRows.length; i++) {
  const out = produced[i + 1]
  if (!out || out[iSku] !== inRows[i][skuCol] || out[iDesc] !== (inRows[i][descCol] ?? '')) misaligned++
}
assert(misaligned === 0, 'row-for-row alignment in ORIGINAL input order', `${misaligned} misaligned`)

// 3. duplicates preserved independently (same SKU appears N times → N output rows)
const counts = new Map()
for (const r of inRows) counts.set(r[skuCol], (counts.get(r[skuCol]) ?? 0) + 1)
const dups = [...counts.entries()].filter(([, n]) => n > 1)
let dupOk = true
for (const [sku] of dups) {
  if (produced.slice(1).filter(r => r[iSku] === sku).length !== counts.get(sku)) dupOk = false
}
assert(dupOk && dups.length > 0, `duplicate SKUs preserved independently (${dups.length} duplicated SKU(s))`)

// 4. blank SKUs preserved
const blanks = inRows.filter(r => !String(r[skuCol] ?? '').trim()).length
if (blanks > 0) {
  const outBlanks = produced.slice(1).filter(r => !String(r[iSku] ?? '').trim()).length
  assert(outBlanks === blanks, 'blank SKU rows preserved', `${outBlanks}/${blanks}`)
} else {
  console.log('  [i] sample has no blank SKUs — loader keeps them by design (dataset.ts)')
}

// 5. no fabricated URLs
const urlCols = ['MFR URL', 'Ref URL 1', 'Ref URL 2', 'Ref URL 3', 'Ref URL 4', 'Ref URL 5']
  .map(n => prodH.indexOf(n))
assert(urlCols.every(i => i >= 0), 'all six URL columns exist in contract position')
assert(produced.slice(1).every(r => urlCols.every(c => !r[c])),
  'zero fabricated URLs (all URL cells empty)')

// 6. identity fields only from legitimate source data
let pnOk = true
for (let i = 0; i < inRows.length; i++) {
  const src = String(inRows[i][skuCol] ?? '')
  const out = produced[i + 1]
  if (src && (out[iPn] !== src || out[iMyPn] !== src)) pnOk = false
  if (!src && (out[iPn] || out[iMyPn])) pnOk = false
}
assert(pnOk, 'PART_NUMBER / SKU - MY_PART_NUMBER match input Mfg_Part_Num verbatim')

// 7. triplets stay paired and dynamic
const labels = new Set()
let orphans = 0
for (const r of produced.slice(1)) {
  for (let n = 1; n <= 50; n++) {
    const li = prodH.indexOf(`ATTRIBUTE_LABEL ${n}`)
    const vi = prodH.indexOf(`ATTRIBUTE_VALUE ${n}`)
    if ((r[li] ? 1 : 0) ^ (r[vi] ? 1 : 0)) orphans++
    if (r[li]) labels.add(`${r[li]}=${vi}`)
  }
}
assert(orphans === 0, 'no orphan labels/values across all 50 triplet slots')
assert(labels.size > 0, 'attribute triplets populated dynamically', `${labels.size} distinct slots used`)

// 8. serialization sanity
let artifacts = 0
for (const r of produced.slice(1)) {
  for (const cell of r) if (/^\s*(\[object Object\]|undefined|null)\s*$/.test(cell)) artifacts++
}
assert(artifacts === 0, 'no serialization artifacts ([object Object]/null/undefined cells)')

console.log('────────────────────────────────────')
if (failures > 0) {
  console.error(`✗ CONTRACT VERIFICATION FAILED — ${failures} assertion(s) failed`)
  process.exit(1)
}
console.log('✓ ALL CONTRACT ASSERTIONS PASSED')
