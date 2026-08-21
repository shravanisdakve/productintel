/**
 * Value & unit normalization.
 * Deterministic, evidence-preserving: raw extracted text is kept alongside
 * the canonical form so nothing is silently rewritten.
 */

const UNIT_ALIASES: Record<string, string> = {
  // length
  in: 'in', inch: 'in', inches: 'in', '"': 'in', mm: 'mm', millimeter: 'mm',
  millimeters: 'mm', cm: 'cm', ft: 'ft', foot: 'ft', feet: 'ft', "'": 'ft',
  m: 'm', meter: 'm', meters: 'm',
  // electrical
  v: 'V', volt: 'V', volts: 'V', a: 'A', amp: 'A', amps: 'A', ampere: 'A',
  amperes: 'A', w: 'W', watt: 'W', watts: 'W', kw: 'kW', kva: 'kVA', va: 'VA',
  hz: 'Hz', ah: 'Ah', mah: 'mAh', kwh: 'kW-hr',
  // light
  lm: 'lm', lumen: 'lm', lumens: 'lm', k: 'K', kelvin: 'K',
  // mechanical
  rpm: 'rpm', psi: 'psi', cfm: 'cfm', n: 'N', kn: 'kN', nm: 'N·m',
  'n·m': 'N·m', 'n-m': 'N·m', btu: 'BTU', btuh: 'BTU/h', gpm: 'gpm', lpm: 'L/min',
  // weight / mass
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb', kg: 'kg', g: 'g', gram: 'g',
  grams: 'g', oz: 'oz', ounce: 'oz', ounces: 'oz', ton: 'ton', tons: 'ton',
  // temperature
  '°f': '°F', f: '°F', '°c': '°C', c: '°C',
  // sound
  dba: 'dBA', db: 'dB',
  // volume
  gal: 'gal', gallon: 'gal', gallons: 'gal', l: 'L', liter: 'L', liters: 'L',
  qt: 'qt', quart: 'qt', quarts: 'qt', ml: 'mL',
  // sheets / counts
  awg: 'AWG', ga: 'AWG', gauge: 'AWG', mil: 'mil', pct: '%', '%': '%',
}

/** Canonicalize a unit token; returns null when unrecognized. */
export function canonicalUnit(raw: string | null | undefined): string | null {
  if (!raw) return null
  const key = raw.trim().toLowerCase().replace(/^°\s*/, '°')
  return UNIT_ALIASES[key] ?? null
}

/** Parse a numeric token that may be a decimal or a fraction ("1/2", "50-1/4"). */
export function parseNumeric(token: string): number | null {
  const t = token.trim().replace(/,/g, '')
  if (/^-?\d+(\.\d+)?$/.test(t)) return parseFloat(t)
  // mixed number like 50-1/4 or 50 1/4
  const mixed = /^(-?\d+)[- ](\d+)\/(\d+)$/.exec(t)
  if (mixed) {
    const whole = parseInt(mixed[1], 10)
    const frac = parseInt(mixed[2], 10) / parseInt(mixed[3], 10)
    return whole < 0 ? whole - frac : whole + frac
  }
  const frac = /^(-?\d+)\/(\d+)$/.exec(t)
  if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10)
  return null
}

export function valuesConflict(a: string, b: string): boolean {
  const na = parseNumeric(a)
  const nb = parseNumeric(b)
  if (na !== null && nb !== null) {
    const scale = Math.max(Math.abs(na), Math.abs(nb), 1)
    return Math.abs(na - nb) / scale > 0.005
  }
  return a.trim().toLowerCase() !== b.trim().toLowerCase()
}

const MINOR_WORDS = new Set(['of', 'and', 'or', 'the', 'for', 'in', 'to', 'with', 'on', 'at', 'by', 'a', 'an'])

export function titleCaseLabel(label: string): string {
  return label
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w, i) => {
      // preserve acronyms/units that arrive fully capitalized (IP, AWG, RPM…)
      if (/[A-Z]/.test(w) && w === w.toUpperCase()) return w
      const lw = w.toLowerCase()
      if (i > 0 && MINOR_WORDS.has(lw)) return lw
      return lw.charAt(0).toUpperCase() + lw.slice(1)
    })
    .join(' ')
}
