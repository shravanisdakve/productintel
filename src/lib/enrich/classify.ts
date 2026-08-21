/**
 * Deterministic product classification.
 *
 * Transparent keyword rules map the input description to a department /
 * class / fine category. Rules only fire on explicit keywords found in the
 * input — when nothing matches, the fields stay empty (never guessed).
 */

export interface Classification {
  dept: string | null
  class: string | null
  fine: string | null
  classpath: string | null
  productName: string | null
  matchedRule: string | null
}

interface CategoryRule {
  id: string
  keywords: RegExp
  dept: string
  klass: string
  fine: string
  productName: string
}

const RULES: CategoryRule[] = [
  { id: 'dishwasher', keywords: /\bdish\s?washer\b/i, dept: 'Appliances', klass: 'Large Appliances', fine: 'Dishwashers', productName: 'Dishwasher' },
  { id: 'refrigerator', keywords: /\b(refrigerator|fridge|freezer)\b/i, dept: 'Appliances', klass: 'Large Appliances', fine: 'Refrigerators & Freezers', productName: 'Refrigerator' },
  { id: 'dryer', keywords: /\b(dryer|drier)\b/i, dept: 'Appliances', klass: 'Large Appliances', fine: 'Clothes Dryers', productName: 'Dryer' },
  { id: 'washer', keywords: /\bwasher\b(?!\/dryer)/i, dept: 'Appliances', klass: 'Large Appliances', fine: 'Clothes Washers', productName: 'Washer' },
  { id: 'range', keywords: /\b(range|stove|oven|cooktop)\b/i, dept: 'Appliances', klass: 'Large Appliances', fine: 'Ranges & Ovens', productName: 'Range' },
  { id: 'microwave', keywords: /\bmicrowave\b/i, dept: 'Appliances', klass: 'Small Appliances', fine: 'Microwaves', productName: 'Microwave' },
  { id: 'window', keywords: /\bwindow\b/i, dept: 'Building Materials', klass: 'Doors & Windows', fine: 'Windows', productName: 'Window' },
  { id: 'door', keywords: /\bdoor\b/i, dept: 'Building Materials', klass: 'Doors & Windows', fine: 'Doors', productName: 'Door' },
  { id: 'decking', keywords: /\b(decking|deck board)\b/i, dept: 'Building Materials', klass: 'Lumber & Composites', fine: 'Decking', productName: 'Decking' },
  { id: 'panel', keywords: /\b(panel(?:ing|s)?)\b/i, dept: 'Building Materials', klass: 'Lumber & Composites', fine: 'Wall Panels', productName: 'Panel' },
  { id: 'lumber', keywords: /\b(lumber|stud|joist|board)\b/i, dept: 'Building Materials', klass: 'Lumber & Composites', fine: 'Lumber', productName: 'Lumber' },
  { id: 'siding', keywords: /\b(siding|lap\b|shake)\b/i, dept: 'Building Materials', klass: 'Siding', fine: 'Siding', productName: 'Siding' },
  { id: 'mortar', keywords: /\b(mortar|grout|cement|concrete mix)\b/i, dept: 'Building Materials', klass: 'Concrete & Mortar', fine: 'Mortar & Cement', productName: 'Mortar' },
  { id: 'insulation', keywords: /\binsulation\b/i, dept: 'Building Materials', klass: 'Insulation', fine: 'Insulation', productName: 'Insulation' },
  { id: 'roofing', keywords: /\b(shingle|roofing|underlayment)\b/i, dept: 'Building Materials', klass: 'Roofing', fine: 'Roofing', productName: 'Roofing' },
  { id: 'abrasive-belt', keywords: /\bsanding belt\b/i, dept: 'Tools', klass: 'Abrasives', fine: 'Sanding Belts', productName: 'Sanding Belt' },
  { id: 'cut-off-disc', keywords: /\b(cut.?off disc|cutting disc|chop disc)\b/i, dept: 'Tools', klass: 'Abrasives', fine: 'Cut-Off Discs', productName: 'Cut-Off Disc' },
  { id: 'flap-disc', keywords: /\bflap disc\b/i, dept: 'Tools', klass: 'Abrasives', fine: 'Flap Discs', productName: 'Flap Disc' },
  { id: 'sandpaper', keywords: /\b(sandpaper|sanding disc|stikit|abrasive sheet|hiolit|abranet)\b/i, dept: 'Tools', klass: 'Abrasives', fine: 'Abrasive Discs & Sheets', productName: 'Abrasive Disc' },
  { id: 'abrasive', keywords: /\b(abrasive|grinding wheel|wire wheel)\b/i, dept: 'Tools', klass: 'Abrasives', fine: 'Abrasives', productName: 'Abrasive' },
  { id: 'drill-bit', keywords: /\b(drill bit|bit\b.*\bdrill|auger)\b/i, dept: 'Tools', klass: 'Power Tool Accessories', fine: 'Drill Bits', productName: 'Drill Bit' },
  { id: 'driver-bit', keywords: /\b(drive.*bit|bit tip|phillips drive|torx)\b/i, dept: 'Tools', klass: 'Power Tool Accessories', fine: 'Driver Bits', productName: 'Driver Bit' },
  { id: 'saw-blade', keywords: /\b(saw blade|blade\b)/i, dept: 'Tools', klass: 'Power Tool Accessories', fine: 'Saw Blades', productName: 'Saw Blade' },
  { id: 'battery', keywords: /\bbattery\b/i, dept: 'Tools', klass: 'Power Tools', fine: 'Batteries & Chargers', productName: 'Battery' },
  { id: 'charger', keywords: /\bcharger\b/i, dept: 'Tools', klass: 'Power Tools', fine: 'Batteries & Chargers', productName: 'Charger' },
  { id: 'power-tool', keywords: /\b(drill|driver|saw|grinder|sander|router|impact)\b/i, dept: 'Tools', klass: 'Power Tools', fine: 'Power Tools', productName: 'Power Tool' },
  { id: 'hand-tool', keywords: /\b(wrench|plier|screwdriver|hammer|chisel|file set)\b/i, dept: 'Tools', klass: 'Hand Tools', fine: 'Hand Tools', productName: 'Hand Tool' },
  { id: 'ceiling-light', keywords: /\bceiling (?:light|lt|fixture)\b/i, dept: 'Lighting', klass: 'Ceiling Lighting', fine: 'Ceiling Lights', productName: 'Ceiling Light' },
  { id: 'bath-light', keywords: /\bbath (?:light|lt)\b/i, dept: 'Lighting', klass: 'Bathroom Lighting', fine: 'Bath Lights', productName: 'Bath Light' },
  { id: 'lamp', keywords: /\b(lamp|lantern|pendant|chandelier)\b/i, dept: 'Lighting', klass: 'Decorative Lighting', fine: 'Lamps', productName: 'Lamp' },
  { id: 'light-bulb', keywords: /\b(led\b|bulb|lamp.*\b\d+w\b)/i, dept: 'Lighting', klass: 'Light Bulbs', fine: 'LED Bulbs', productName: 'LED Bulb' },
  { id: 'outdoor-light', keywords: /\b(flood light|security light|landscape light|outdoor light)\b/i, dept: 'Lighting', klass: 'Outdoor Lighting', fine: 'Outdoor Lights', productName: 'Outdoor Light' },
  { id: 'wire', keywords: /\b(cord|wire|cable|thhn|romex)\b/i, dept: 'Electrical', klass: 'Wire & Cable', fine: 'Electrical Wire', productName: 'Electrical Wire' },
  { id: 'receptacle', keywords: /\b(receptacle|outlet|switch)\b/i, dept: 'Electrical', klass: 'Wiring Devices', fine: 'Receptacles & Switches', productName: 'Wiring Device' },
  { id: 'breaker', keywords: /\bbreaker\b/i, dept: 'Electrical', klass: 'Circuit Protection', fine: 'Circuit Breakers', productName: 'Circuit Breaker' },
  { id: 'fastener', keywords: /\b(screw|bolt|nail|anchor|washer\b|nut\b)/i, dept: 'Hardware', klass: 'Fasteners', fine: 'Fasteners', productName: 'Fastener' },
  { id: 'bracket', keywords: /\b(bracket|hanger|strap)\b/i, dept: 'Hardware', klass: 'Structural Hardware', fine: 'Brackets & Hangers', productName: 'Bracket' },
  { id: 'faucet', keywords: /\bfaucet\b/i, dept: 'Plumbing', klass: 'Plumbing Fixtures', fine: 'Faucets', productName: 'Faucet' },
  { id: 'pipe', keywords: /\b(pipe|pvc\b|cpvc\b|fitting|elbow|coupling)\b/i, dept: 'Plumbing', klass: 'Pipe & Fittings', fine: 'Pipe & Fittings', productName: 'Pipe Fitting' },
  { id: 'valve', keywords: /\bvalve\b/i, dept: 'Plumbing', klass: 'Valves', fine: 'Valves', productName: 'Valve' },
  { id: 'pump', keywords: /\bpump\b/i, dept: 'Plumbing', klass: 'Pumps', fine: 'Pumps', productName: 'Pump' },
  { id: 'water-heater', keywords: /\bwater heater\b/i, dept: 'Plumbing', klass: 'Water Heaters', fine: 'Water Heaters', productName: 'Water Heater' },
  { id: 'paint', keywords: /\b(paint|primer|stain|sealer)\b/i, dept: 'Paint & Supplies', klass: 'Paint', fine: 'Paint & Primers', productName: 'Paint' },
  { id: 'caulk', keywords: /\b(caulk|adhesive|glue|epoxy)\b/i, dept: 'Paint & Supplies', klass: 'Adhesives & Sealants', fine: 'Caulks & Adhesives', productName: 'Adhesive' },
  { id: 'hvac', keywords: /\b(hvac|furnace|air conditioner|mini split|thermostat|filter)\b/i, dept: 'HVAC', klass: 'HVAC Equipment', fine: 'HVAC', productName: 'HVAC Equipment' },
]

export function classifyProduct(desc: string): Classification {
  for (const rule of RULES) {
    if (rule.keywords.test(desc)) {
      return {
        dept: rule.dept,
        class: rule.klass,
        fine: rule.fine,
        classpath: `${rule.dept}>${rule.klass}>${rule.fine}`,
        productName: rule.productName,
        matchedRule: rule.id,
      }
    }
  }
  return { dept: null, class: null, fine: null, classpath: null, productName: null, matchedRule: null }
}

/**
 * Category-aware retrieval probes used to honestly measure completeness:
 * we search for these specs; anything not found is reported Unknown.
 */
const PROBE_SETS: { match: RegExp; probes: string[] }[] = [
  { match: /\b(disc|belt|sheet|abrasive|sandpaper|grit)\b/i, probes: ['Grit Size', 'Diameter', 'Arbor Hole', 'Speed Rating'] },
  { match: /\b(bulb|led|lamp|light)\b/i, probes: ['Wattage Rating', 'Lumens', 'Color Temperature', 'Voltage Rating', 'Base Type'] },
  { match: /\b(charger|battery|drill|driver|tool)\b/i, probes: ['Voltage Rating', 'Amperage Rating', 'Battery Capacity', 'Weight'] },
  { match: /\b(dishwasher|refrigerator|fridge|washer|dryer|range|oven)\b/i, probes: ['Voltage Rating', 'Amperage Rating', 'Capacity', 'Sound Level', 'Dimensions', 'Warranty'] },
  { match: /\b(wire|cord|cable)\b/i, probes: ['Wire Gauge', 'Voltage Rating', 'Temperature Rating'] },
  { match: /\b(screw|bolt|nail|fastener|anchor)\b/i, probes: ['Diameter', 'Length', 'Material', 'Finish'] },
  { match: /\b(pipe|fitting|valve|faucet|pump)\b/i, probes: ['Size', 'Pressure Rating', 'Material', 'Connection Type'] },
]

const GENERIC_PROBES = ['Dimensions', 'Material', 'Color', 'Weight']

/** Probes are derived from THIS product's description — dynamic per product. */
export function probesForProduct(desc: string): string[] {
  const probes = new Set<string>()
  for (const set of PROBE_SETS) {
    if (set.match.test(desc)) set.probes.forEach(p => probes.add(p))
  }
  if (probes.size === 0) GENERIC_PROBES.forEach(p => probes.add(p))
  return [...probes]
}
