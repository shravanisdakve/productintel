#!/usr/bin/env node
/**
 * End-to-end smoke test against a running dev server.
 *
 *   1. loads the bundled UniHack input dataset
 *   2. enriches a small batch (default 8 products)
 *   3. polls the checkpointed run until completion
 *   4. exports the 252-column CSV and validates it against the contract
 *
 * Usage:
 *   npm run dev            # in one terminal
 *   node scripts/smoke-test.mjs [batchSize]
 */

const BASE = process.env.APP_URL ?? 'http://localhost:3000'
const BATCH = Number(process.argv[2] ?? 8)

async function api(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts)
  const text = await res.text()
  let body
  try { body = JSON.parse(text) } catch { body = text }
  if (!res.ok) throw new Error(`${path} → ${res.status}: ${typeof body === 'string' ? body.slice(0, 200) : body.error ?? ''}`)
  return body
}

async function main() {
  console.log(`ProductIntel smoke test → ${BASE}`)

  // 1. dataset
  const ds = await api('/api/dataset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'bundled' }),
  })
  console.log(`✓ dataset loaded: ${ds.count} products (${ds.sourceName})`)

  // 2. single enrichment (deep check)
  const preview = await api('/api/dataset')
  const firstSku = preview.preview[0]?.sku
  if (!firstSku) throw new Error('dataset preview empty')
  const single = await api('/api/enrich', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sku: firstSku }),
  })
  const valued = single.product.attributes.filter(a => a.value !== null)
  const unknowns = single.product.attributes.filter(a => a.status === 'Unknown')
  console.log(`✓ single enrich ${firstSku}: IQ ${single.product.iqScore}/100 · ${valued.length} valued · ${unknowns.length} unknown · ${single.stages.length} stages executed`)
  for (const s of single.stages) {
    console.log(`    [${s.status === 'done' ? '✓' : '○'}] ${s.name}: ${s.detail}`)
  }

  // 3. batch run
  const { runId, total } = await api('/api/enrich/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ limit: BATCH }),
  })
  console.log(`✓ batch started: ${runId.slice(0, 8)} (${total} products)`)

  let run
  const startedAt = Date.now()
  while (true) {
    await new Promise(r => setTimeout(r, 600))
    run = await api(`/api/enrich/batch/${runId}`)
    process.stdout.write(`\r  progress: ${run.processed}/${run.total} (ok ${run.succeeded}, failed ${run.failed})`)
    if (run.status !== 'running') break
    if (Date.now() - startedAt > 120_000) throw new Error('batch timed out after 120s')
  }
  console.log(`\n✓ batch ${run.status}`)

  // 4. export + validate
  const exportRes = await fetch(`${BASE}/api/export?download=1`)
  if (!exportRes.ok) throw new Error(`export failed: ${exportRes.status}`)
  const csv = await exportRes.text()
  console.log(`✓ exported CSV (${(csv.length / 1024).toFixed(1)} KB, headers=${exportRes.headers.get('x-header-count')}, rows=${exportRes.headers.get('x-row-count')})`)

  const form = new FormData()
  form.append('file', new Blob([csv], { type: 'text/csv' }), 'export.csv')
  const report = await api('/api/validate', { method: 'POST', body: form })
  console.log(`✓ contract validation: valid=${report.valid} headers=${report.headerCount}/${report.expectedCount} missing=${report.missingHeaders.length} extra=${report.extraHeaders.length} rows=${report.dataRowCount}`)

  if (!report.valid) {
    console.error('✗ schema validation FAILED', JSON.stringify(report, null, 2))
    process.exit(1)
  }

  console.log('\n✓ SMOKE TEST PASSED')
}

main().catch(err => {
  console.error(`\n✗ SMOKE TEST FAILED: ${err.message}`)
  process.exit(1)
})
