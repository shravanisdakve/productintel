import type { EnrichedProduct, ProductAttribute, ProductDocument } from '@/types/rag'
import type { UniHackSchema } from '@/lib/unihack/schema'

/**
 * UniHack output row builder.
 *
 * Maps an EnrichedProduct onto the exact 252-column contract. Rules:
 *  - input fields pass through verbatim
 *  - every populated spec traces to extracted evidence
 *  - unsupported fields stay EMPTY — never fabricated
 *  - the 50 ATTRIBUTE triplets are filled dynamically per product
 */

const DOC_KIND_TO_COLUMN: Record<string, string> = {
  Datasheet: 'Specification Sheet',
  Manual: 'Instruction/Installation Manual',
  Catalog: 'Catalog',
  SDS: 'SDS',
}

const DIMENSION_COLUMN_MAP: Record<string, { col: 'LENGTH' | 'WIDTH' | 'HEIGHT' | 'WEIGHT' | 'VOLUME'; uom: string }> = {
  length: { col: 'LENGTH', uom: 'LENGTH_UOM' },
  width: { col: 'WIDTH', uom: 'WIDTH_UOM' },
  height: { col: 'HEIGHT', uom: 'HEIGHT_UOM' },
  weight: { col: 'WEIGHT', uom: 'WEIGHT_UOM' },
  volume: { col: 'VOLUME', uom: 'VOLUME_UOM' },
}

export function buildOutputRow(
  product: EnrichedProduct,
  schema: UniHackSchema,
  documents: ProductDocument[],
): string[] {
  const row = new Array<string>(schema.headers.length).fill('')
  const set = (header: string, value: string | null | undefined) => {
    const idx = schema.headers.indexOf(header)
    if (idx !== -1 && value != null && value !== '') row[idx] = String(value)
  }

  // ── Identity passthrough (verbatim from the input record) ──────────────────
  set('Mfg_Part_Num', product.Mfg_Part_Num)
  set('PART_NUMBER', product.Mfg_Part_Num)
  set('SKU - MY_PART_NUMBER', product.Mfg_Part_Num)
  set('Part_Desc', product.Part_Desc)
  set('E1_Brand', product.E1_Brand)
  set('Unilog_Brand', product.Unilog_Brand)
  set('DIB_Brand', product.DIB_Brand)
  set('Part_Manuf', product.Part_Manuf)

  // ── Derived identity ───────────────────────────────────────────────────────
  set('MANUFACTURER_NAME', product.manufacturerName)
  set('BRAND_NAME', product.brandName)
  set('MANUFACTURER_PART_NUMBER', product.Mfg_Part_Num)
  set('Dept', product.category.dept)
  set('Class', product.category.class)
  set('Fine', product.category.fine)
  set('Classpath', product.category.classpath)
  set('Product Name', product.productName)

  const attrs = product.attributes.filter(a => a.value !== null)
  const verified = attrs.filter(a => a.status === 'Verified')
  const byLabel = (label: string) =>
    attrs.find(a => a.attribute.toLowerCase() === label.toLowerCase())

  const fmt = (a: ProductAttribute) => `${a.value}${a.unit ? ` ${a.unit}` : ''}`

  // ── Descriptions (composed ONLY from known facts) ──────────────────────────
  const topAttrs = attrs.slice(0, 6).map(fmt)
  const brandPart = product.brandName ? `${product.brandName} ` : ''
  const mfgPart = product.manufacturerName ? `${product.manufacturerName} ` : ''
  const name = product.productName ?? (product.Part_Desc || product.Mfg_Part_Num)

  set('MOBILE_DESC', [`${mfgPart}${brandPart}`.trim(), name, ...topAttrs.slice(0, 3)].filter(Boolean).join(', '))
  set(
    'INVOICE_DESC',
    [name, ...topAttrs].join(' ').toUpperCase().slice(0, 120),
  )
  set(
    'SHORT_DESC',
    [
      `${brandPart}${name}`.trim(),
      attrs.length > 0 ? `With ${topAttrs.slice(0, 3).join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 240),
  )
  set(
    'LONG_DESC1',
    [`${brandPart}${name}`.trim(), attrs.length > 0 ? attrs.map(fmt).join(', ') : '']
      .filter(Boolean)
      .join('. ')
      .slice(0, 1024),
  )
  set('RETAIL_DESC', [name, ...topAttrs.slice(0, 4)].join(', ').slice(0, 240))
  set(
    'MARKETING_DESCRIPTION',
    [
      `${brandPart}${mfgPart}${name}`.trim(),
      attrs.length > 0 ? `Key specifications: ${attrs.map(fmt).join('; ')}` : '',
    ]
      .filter(Boolean)
      .join('. ')
      .slice(0, 1024),
  )

  // ── Item features: only real evidence lines from documents ─────────────────
  const featureLines = verified
    .map(a => a.evidenceSnippet)
    .filter((s): s is string => !!s && s.includes(':') && s.length <= 160)
  featureLines.slice(0, 20).forEach((line, i) => set(`ITEM_FEATURES_${i + 1}`, line))

  // ── Labeled evidence fields (only when a source actually stated them) ──────
  const specialLabels = ['With', 'Standard/Approvals', 'Prop 65', 'Application', 'Includes', 'Warranty', 'Country Of Origin']
  for (const label of specialLabels) {
    const attr = byLabel(label)
    if (attr) set(label, fmt(attr))
  }

  // ── Packaging ──────────────────────────────────────────────────────────────
  const pkgQty = byLabel('Package Quantity')
  if (pkgQty?.value) set('Standard Packaging Information', `${pkgQty.value} per package`)

  // ── Physical dimensions ────────────────────────────────────────────────────
  for (const [label, target] of Object.entries(DIMENSION_COLUMN_MAP)) {
    const attr = byLabel(label === 'weight' ? 'Weight' : label.charAt(0).toUpperCase() + label.slice(1))
    if (attr?.value) {
      set(target.col, attr.value)
      if (attr.unit) set(target.uom, attr.unit)
    }
  }

  // ── Dynamic ATTRIBUTE triplets (up to 50, per-product) ────────────────────
  const exportable = [...verified, ...attrs.filter(a => a.status !== 'Verified')]
  exportable.slice(0, schema.triplets.length).forEach((attr, i) => {
    const t = schema.triplets[i]
    row[t.labelIdx] = attr.attribute
    row[t.valueIdx] = attr.value ?? ''
    row[t.uomIdx] = attr.unit ?? ''
  })

  // ── Document links: only files actually uploaded & indexed FOR THIS SKU ───
  const skuUpper = product.Mfg_Part_Num.toUpperCase()
  const linkedDocs = documents.filter(
    d =>
      d.status === 'Indexed' &&
      (d.associatedSkus.some(s => s.toUpperCase() === skuUpper) ||
        d.productsReferenced.some(s => s.toUpperCase() === skuUpper)),
  )
  for (const doc of linkedDocs) {
    const column = DOC_KIND_TO_COLUMN[doc.kind]
    if (column) set(column, doc.name)
  }

  return row
}
