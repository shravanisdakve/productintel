import 'server-only'
import type { EnrichedProduct, ProductDocument } from '@/types/rag'
import { serializeCsv } from '@/lib/csv'
import { loadOutputSchema } from '@/lib/unihack/schema'
import { buildOutputRow } from '@/lib/unihack/map-row'

/**
 * Deterministic export: EnrichedProduct[] → UniHackOutputRow[] → CSV.
 * The output ALWAYS contains all 252 contract headers, even when empty.
 */
export async function exportProductsToCsv(
  products: EnrichedProduct[],
  documents: ProductDocument[],
): Promise<{ csv: string; headers: string[]; rowCount: number }> {
  const schema = await loadOutputSchema()
  const rows = products.map(p => buildOutputRow(p, schema, documents))
  return {
    csv: serializeCsv(schema.headers, rows),
    headers: schema.headers,
    rowCount: rows.length,
  }
}
