import { canonicalUnit, titleCaseLabel } from '@/lib/enrich/normalize'

/**
 * Deterministic specification extraction.
 *
 * Two complementary strategies — no model knowledge, only text evidence:
 *
 * 1. Labeled-line parser: any "Label: value unit" line found in retrieved
 *    document chunks becomes a candidate attribute. This is fully dynamic:
 *    whatever the datasheet lists, we extract.
 *
 * 2. Spec miners: ordered regex miners for common industrial spec shapes
 *    (grit, voltage, dimensions, …). Each miner blanks its matched span so
 *    overlapping miners never double-report the same text.
 */

export interface Candidate {
  attribute: string
  value: string
  unit: string | null
  raw: string
  via: 'labeled-line' | 'pattern'
}

interface Miner {
  attribute: string
  uom: string | null
  regex: RegExp
  build: (m: RegExpExecArray) => { value: string; unit?: string | null } | null
}

const MINERS: Miner[] = [
  {
    // "14"x1/8"x1"", "2.75x30", "4'x10'", "4-1/2x4-1/2x2", "24 in W x 24-1/4 in D"
    // Supports mixed numbers (4-1/2) and optional 3rd dimension factor.
    attribute: 'Dimensions',
    uom: null,
    regex: new RegExp(
      String.raw`(?<![A-Za-z0-9])(\d+(?:-\d+/\d+|\s\d+/\d+|/\d+|\.\d+)?)\s?((?:["']|IN(?:CH(?:ES)?)?|MM|CM|FT))?\s*[xX×]\s*(\d+(?:-\d+/\d+|\s\d+/\d+|/\d+|\.\d+)?)\s?((?:["']|IN(?:CH(?:ES)?)?|MM|CM|FT))?(?:\s*[xX×]\s*(\d+(?:-\d+/\d+|\s\d+/\d+|/\d+|\.\d+)?))?`,
      'gi',
    ),
    build: m => ({
      value: [m[1], m[3], m[5]].filter(Boolean).join(' x '),
      unit: canonicalUnit((m[2] || m[4] || '').trim()),
    }),
  },
  {
    attribute: 'Grit Size',
    uom: null,
    // P40…P9999 — 2-digit grits (P80, P60) are common and must not be missed
    regex: /\bP(\d{2,4})\b/g,
    build: m => ({ value: `P${m[1]}` }),
  },
  {
    attribute: 'Voltage Rating',
    uom: 'V',
    // Handles single ("120V"), repeated ("12V/20V") and ranged ("120/240V")
    // forms as ONE value — dual-voltage is a spec, not a conflict.
    regex: /(?<![A-Za-z0-9])(?:\d+(?:\.\d+)?(?:\s*VOLTS?|\s*V(?![A-Za-z]))(?:\s*\/\s*)?){1,3}/gi,
    build: m => {
      const nums = m[0].match(/\d+(?:\.\d+)?/g)
      return { value: nums ? nums.join('/') : m[0].trim() }
    },
  },
  {
    attribute: 'Amperage Rating',
    uom: 'A',
    regex: /(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*(?:AMPS?|A)\b(?!\w)(?!\s*-\s*\d)/gi,
    build: m => ({ value: m[1] }),
  },
  {
    attribute: 'Wattage Rating',
    uom: 'W',
    regex: /(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*W\b(?!\s*-?\s*(?:HR|HRS?|K))(?!\s*-\s*\d)/gi,
    build: m => ({ value: m[1] }),
  },
  {
    attribute: 'Lumens',
    uom: 'lm',
    regex: /(?<![A-Za-z0-9])(\d+(?:,\d{3})*(?:\.\d+)?)\s*LUMENS?\b|(?<![A-Za-z0-9])(\d+(?:,\d{3})*(?:\.\d+)?)\s*LM\b/gi,
    build: m => ({ value: (m[1] || m[2]).replace(/,/g, '') }),
  },
  {
    attribute: 'Color Temperature',
    uom: 'K',
    regex: /(?<![A-Za-z0-9-])(\d{2}|\d{4})\s*K\b(?!\w)(?!\s*-)/g,
    build: m => ({ value: m[1].length === 2 ? String(parseInt(m[1], 10) * 100) : m[1] }),
  },
  {
    attribute: 'Package Quantity',
    uom: null,
    regex: /(?<![A-Za-z0-9])(\d+)\s*(?:PCS?|PIECES?|PK\b|PACK\b|DISC\s*\/\s*BOX|PER\s*BOX|COUNT\b)/gi,
    build: m => ({ value: m[1] }),
  },
  {
    attribute: 'Battery Capacity',
    uom: 'Ah',
    regex: /(?<![A-Za-z0-9-])(\d+(?:\.\d+)?)\s*AH\b(?!\w)/gi,
    build: m => ({ value: m[1] }),
  },
  {
    attribute: 'Speed Rating',
    uom: 'rpm',
    regex: /(?<![A-Za-z0-9-])(\d+(?:,\d{3})*)\s*RPM\b/gi,
    build: m => ({ value: m[1].replace(/,/g, '') }),
  },
  {
    attribute: 'Pressure Rating',
    uom: 'psi',
    regex: /(?<![A-Za-z0-9-])(\d+(?:,\d{3})*(?:\.\d+)?)\s*PSI\b/gi,
    build: m => ({ value: m[1].replace(/,/g, '') }),
  },
  {
    attribute: 'Air Flow',
    uom: 'cfm',
    regex: /(?<![A-Za-z0-9-])(\d+(?:,\d{3})*)\s*CFM\b/gi,
    build: m => ({ value: m[1].replace(/,/g, '') }),
  },
  {
    attribute: 'Heating Capacity',
    uom: 'BTU',
    regex: /(?<![A-Za-z0-9-])(\d+(?:,\d{3})*)\s*BTU\b/gi,
    build: m => ({ value: m[1].replace(/,/g, '') }),
  },
  {
    attribute: 'Ingress Protection',
    uom: null,
    regex: /\bIP(\d{2})\b/g,
    build: m => ({ value: `IP${m[1]}` }),
  },
  {
    attribute: 'Wire Gauge',
    uom: 'AWG',
    regex: /(?<![A-Za-z0-9])(\d{1,2})\s*(?:AWG|GA\.?)(?!\w)/gi,
    build: m => ({ value: m[1] }),
  },
  {
    attribute: 'Temperature Rating',
    uom: null,
    regex: /(?<![A-Za-z0-9])(-?\d+(?:\.\d+)?)\s*(?:TO\s*-?\d+(?:\.\d+)?\s*)?°\s*([FC])\b/g,
    build: m => ({ value: m[1], unit: `°${m[2].toUpperCase()}` }),
  },
  {
    attribute: 'Torque Rating',
    uom: null,
    regex: /(?<![A-Za-z0-9])(\d+(?:\.\d+)?)\s*(?:FT\.?\s?-?\s?LBS?|N\.?\s?-?\s?M)\b/gi,
    build: m => ({
      value: m[1],
      unit: /FT/i.test(m[0]) ? 'ft-lb' : 'N·m',
    }),
  },
  {
    // multi-character weight units may attach directly: "25KG", "12oz", "5lbs"
    attribute: 'Weight',
    uom: null,
    regex: /(?<![A-Za-z0-9-])(\d+(?:\.\d+)?)(?:\s*)(?:LBS?|POUNDS?|KGS?|KILOGRAMS?|OZ\b|OUNCES?|GRAMS?)\b/gi,
    build: m => ({ value: m[1], unit: canonicalUnit(m[2]) }),
  },
  {
    // bare "g"/"kg" require an explicit space: "250 g", never "STS06G"
    attribute: 'Weight',
    uom: null,
    regex: /(?<![A-Za-z0-9-])(\d+(?:\.\d+)?)\s+(G|KG)\b/gi,
    build: m => ({ value: m[1], unit: canonicalUnit(m[2]) }),
  },
  {
    // single quoted dimension not already consumed by Dimensions miner.
    // The lookbehind also rejects starts after x/X/× (dimension context) or
    // inside fraction tails ("…1/4"" after 'x') so no phantom sizes appear.
    attribute: 'Size',
    uom: 'in',
    regex: /(?<![A-Za-z0-9/xX×.])(\d+(?:\/\d+)?(?:\.\d+)?)"(?=[\s),.;]|$)/g,
    build: m => ({ value: m[1] }),
  },
]

/** Run all pattern miners over a text, blanking matched spans as we go. */
export function mineSpecPatterns(text: string): Candidate[] {
  let working = text
  const out: Candidate[] = []

  for (const miner of MINERS) {
    const re = new RegExp(miner.regex.source, miner.regex.flags)
    let m: RegExpExecArray | null
    const matches: RegExpExecArray[] = []
    while ((m = re.exec(working)) !== null) {
      matches.push(m)
      if (m.index === re.lastIndex) re.lastIndex++
      if (matches.length > 50) break
    }
    for (const match of matches) {
      const built = miner.build(match)
      if (!built || !built.value.trim()) continue
      const unit = built.unit !== undefined ? built.unit : miner.uom
      out.push({
        attribute: miner.attribute,
        value: built.value.trim(),
        unit: unit ?? null,
        raw: match[0].trim(),
        via: 'pattern',
      })
      // blank the consumed span so later miners can't double-count it
      working =
        working.slice(0, match.index) +
        ' '.repeat(match[0].length) +
        working.slice(match.index + match[0].length)
    }
  }
  return out
}

// ── Labeled-line extraction ("Bore diameter: 25 mm") ─────────────────────────

const LABEL_RE = /^([A-Za-z][A-Za-z0-9 /()&#,'.\u2019-]{1,48}?)\s*[:\uFF1A]\s*(.+)$/
const VALUE_UNIT_RE = /^(.+?)\s+([a-zA-Z°µ%/]{1,6}\.?)$/

export function mineLabeledLines(text: string): Candidate[] {
  const out: Candidate[] = []
  for (const rawLine of text.split(/\n|(?<=;)\s|(?<=•)\s*/)) {
    const line = rawLine.replace(/^[\s\-•*\u2022\u25AA\d.)]+/, '').trim()
    if (line.length < 5 || line.length > 160) continue
    const lm = LABEL_RE.exec(line)
    if (!lm) continue

    const label = titleCaseLabel(lm[1])
    const rest = lm[2].trim()
    if (!rest) continue

    // split trailing unit when the value is numeric-ish
    let value = rest
    let unit: string | null = null
    if (/[\d]/.test(rest)) {
      const vm = VALUE_UNIT_RE.exec(rest)
      if (vm && canonicalUnit(vm[2])) {
        value = vm[1].trim()
        unit = canonicalUnit(vm[2])
      }
    }

    // reject sentences masquerading as labels
    if (value.split(/\s+/).length > 12) continue

    out.push({ attribute: label, value, unit, raw: line, via: 'labeled-line' })
  }
  return out
}

/** Extract candidates from arbitrary evidence text (both strategies). */
export function extractCandidates(text: string): Candidate[] {
  // URLs are stripped before mining: numeric path segments ("/2x4", "/P80")
  // are identifiers, not product specifications.
  return extractCandidatesFromText(text.replace(/https?:\/\/\S+/gi, ' '))
}

function extractCandidatesFromText(text: string): Candidate[] {
  return [...mineLabeledLines(text), ...mineSpecPatterns(text)]
}
