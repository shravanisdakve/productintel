/**
 * Semantic schema-mapping layer.
 *
 * Evaluation datasets will not always ship the sample's exact six column
 * names. This module recognizes WHAT a column means (part number,
 * description, brand, manufacturer, …) regardless of its header spelling
 * and maps it onto the canonical internal product shape, so the whole
 * downstream pipeline stays dataset-agnostic.
 *
 * Matching strategy, most-specific first:
 *   1. exact header match against known aliases
 *   2. normalized match (lowercase, non-alphanumerics stripped)
 *   3. containment heuristic (header contains alias or vice versa)
 * Each real column is consumed by at most one semantic field; each field
 * takes the first unmatched column that matches.
 */

export type SemanticField =
  | 'partNumber'
  | 'sku'
  | 'description'
  | 'brandE1'
  | 'brandUnilog'
  | 'brandDIB'
  | 'brandGeneric'
  | 'manufacturer'
  | 'model'
  | 'upc'
  | 'ean'
  | 'gtin'
  | 'category'
  | 'dimensions'
  | 'quantity'

export interface SemanticFieldDef {
  field: SemanticField
  /** Human label used in reports/UI. */
  label: string
  /** Core fields degrade gracefully when missing; identity is expected. */
  core: boolean
  /** Consequence shown in the UI when this core field is absent. */
  missingNote?: string
  aliases: string[]
}

/** Evaluation order = priority when one header could satisfy two fields. */
export const SEMANTIC_FIELDS: SemanticFieldDef[] = [
  {
    field: 'partNumber',
    label: 'Part number',
    core: true,
    missingNote: 'PART_NUMBER / SKU export columns stay blank for rows without an identifier.',
    aliases: [
      'mfgpartnum', 'mfrpartnum', 'mfgrpartnum', 'manufacturerpartnumber', 'mfgpartnumber',
      'mfrpartnumber', 'mpn', 'partnumber', 'partnum', 'partno',
      'catalognumber', 'catnumber', 'itemnumber', 'itemno',
    ],
  },
  {
    field: 'description',
    label: 'Product description',
    core: true,
    missingNote: 'Without a description, classification and extraction have no text to work with — attributes will be Unknown.',
    aliases: [
      'partdesc', 'partdescription', 'productdescription', 'itemdescription', 'desc',
      'description', 'productname', 'itemname', 'name', 'shortdescription', 'longdescription',
    ],
  },
  {
    field: 'brandE1',
    label: 'E1 brand',
    core: true,
    missingNote: 'E1_Brand export column stays blank.',
    aliases: ['e1brand', 'e1brandname', 'e1'],
  },
  {
    field: 'brandUnilog',
    label: 'Unilog brand',
    core: true,
    missingNote: 'Unilog_Brand export column stays blank.',
    aliases: ['unilogbrand', 'unilogbrandname', 'unilog'],
  },
  {
    field: 'brandDIB',
    label: 'DIB brand',
    core: true,
    missingNote: 'DIB_Brand export column stays blank.',
    aliases: ['dibbrand', 'dibbrandname', 'dib'],
  },
  {
    field: 'manufacturer',
    label: 'Manufacturer',
    core: true,
    missingNote: 'Manufacturer falls back to Unknown; MANUFACTURER_NAME is left blank rather than guessed.',
    aliases: [
      'partmanuf', 'partmanufacturer', 'manufacturer', 'manufacturernumber', 'manufacturername',
      'manuf', 'mfg', 'mfr', 'mfgr', 'vendor', 'supplier', 'brandmanufacturer',
    ],
  },
  {
    field: 'brandGeneric',
    label: 'Brand',
    core: false,
    aliases: ['brand', 'brandname', 'productbrand'],
  },
  { field: 'sku', label: 'SKU', core: false, aliases: ['sku', 'skuid', 'storesku', 'mysku', 'skunumber'] },
  { field: 'model', label: 'Model', core: false, aliases: ['model', 'modelnumber', 'modelno'] },
  { field: 'upc', label: 'UPC', core: false, aliases: ['upc', 'upccode', 'upca'] },
  { field: 'ean', label: 'EAN', core: false, aliases: ['ean', 'eancode', 'ean13'] },
  { field: 'gtin', label: 'GTIN', core: false, aliases: ['gtin', 'gtincode'] },
  { field: 'category', label: 'Category', core: false, aliases: ['category', 'categories', 'class', 'dept', 'department', 'commodity', 'producttype'] },
  { field: 'dimensions', label: 'Dimensions', core: false, aliases: ['dimensions', 'dims', 'size', 'productsize'] },
  { field: 'quantity', label: 'Package quantity', core: false, aliases: ['quantity', 'qty', 'packageqty', 'packagequantity', 'packsize', 'unitsperpackage'] },
]

export interface SemanticMapping {
  field: SemanticField
  label: string
  column: string
}

export interface SchemaMap {
  /** Ordered recognized mappings (field → source column). */
  mappings: SemanticMapping[]
  /** Quick lookup. */
  byField: Partial<Record<SemanticField, string>>
  /** Headers not claimed by any semantic field — kept as passthrough data. */
  unmappedColumns: string[]
  /** Core semantic fields with no matching column. */
  missingCore: SemanticFieldDef[]
}

const normalize = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * Map CSV headers onto semantic fields. Never throws — an unrecognized
 * schema yields mappings for whatever was recognizable plus a report of
 * what is missing, so ingestion can degrade gracefully.
 */
export function mapSchema(headers: string[]): SchemaMap {
  const remaining = new Set(headers.filter(h => h.trim() !== ''))
  const mappings: SemanticMapping[] = []
  const byField: Partial<Record<SemanticField, string>> = {}

  for (const def of SEMANTIC_FIELDS) {
    let claimed: string | null = null

    // 1. exact alias match (normalized)
    for (const h of remaining) {
      const n = normalize(h)
      if (def.aliases.includes(n)) {
        claimed = h
        break
      }
    }
    // 2. containment heuristic — only specific (>=6 char) aliases participate,
    //    and only when the HEADER contains the alias ("MY_MFG_PART_NUM" ⊃
    //    "partnum"). The reverse direction would let "e1brandname" swallow
    //    generic "brandname" headers.
    if (!claimed) {
      for (const h of remaining) {
        const n = normalize(h)
        if (n.length < 3) continue
        if (def.aliases.some(a => a.length >= 6 && n.includes(a))) {
          claimed = h
          break
        }
      }
    }

    if (claimed) {
      remaining.delete(claimed)
      byField[def.field] = claimed
      mappings.push({ field: def.field, label: def.label, column: claimed })
    }
  }

  const foundFields = new Set(mappings.map(m => m.field))
  const missingCore = SEMANTIC_FIELDS.filter(f => f.core && !foundFields.has(f.field))

  return { mappings, byField, unmappedColumns: [...remaining], missingCore }
}
