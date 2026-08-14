/**
 * Electrician Mode (brief §16).
 *
 * Parses a free-text circuit description such as
 *
 *   "32 A single-phase circuit, 35 m, TPS, clipped direct"
 *
 * into a partial cable-selection input, then reports precisely which fields are
 * still missing so the UI can ask for those and nothing else.
 *
 * This is a deterministic rule-based parser, not a language model: it runs
 * offline, it is unit-testable, and it never invents a value. Anything it
 * cannot read with confidence is reported as missing (brief §14: "Do not guess
 * missing parameters").
 */

import type {
  ConductorMaterial,
  InsulationType,
  InstallationMethodId,
  LengthBasis,
  LoadedConductors,
  PhaseConfig,
} from '../types';
import { INSTALLATION_METHODS } from '../data/installation';
import { NOMINAL_VOLTAGES } from '../data/protection';

export interface ParsedCircuit {
  designCurrent?: number;
  deviceRating?: number;
  phase?: PhaseConfig;
  voltage?: number;
  length?: number;
  lengthBasis?: LengthBasis;
  material?: ConductorMaterial;
  insulation?: InsulationType;
  method?: InstallationMethodId;
  loadedConductors?: LoadedConductors;
  ambientC?: number;
  circuitsInGroup?: number;
  powerFactor?: number;
  /** Real power in watts, when the user gave kW rather than amps. */
  powerW?: number;
}

export type MissingField =
  | 'designCurrent'
  | 'phase'
  | 'length'
  | 'lengthBasis'
  | 'material'
  | 'insulation'
  | 'method'
  | 'ambientC'
  | 'circuitsInGroup';

export interface ParseResult {
  parsed: ParsedCircuit;
  /** Fields that must be supplied before a cable selection can be run. */
  missing: MissingField[];
  /** Human-readable account of what was understood, for confirmation. */
  understood: string[];
  /** Phrases the parser could not interpret. */
  unrecognised: string[];
}

interface Pattern<T> {
  re: RegExp;
  value: T;
  label: string;
}

const PHASE_PATTERNS: Pattern<PhaseConfig>[] = [
  { re: /\b(3|three)[\s-]*(phase|ph|φ)\b/i, value: 'three', label: 'three phase' },
  { re: /\b(1|single)[\s-]*(phase|ph|φ)\b/i, value: 'single', label: 'single phase' },
  { re: /\b(tpn|3p\+n|3ph)\b/i, value: 'three', label: 'three phase' },
  { re: /\b(spn|1ph)\b/i, value: 'single', label: 'single phase' },
];

const MATERIAL_PATTERNS: Pattern<ConductorMaterial>[] = [
  { re: /\b(al|alum(?:in(?:i)?um)?)\b/i, value: 'aluminium', label: 'aluminium conductors' },
  { re: /\b(cu|copper)\b/i, value: 'copper', label: 'copper conductors' },
];

const INSULATION_PATTERNS: Pattern<InsulationType>[] = [
  { re: /\b(xlpe|x[\s-]?90|thermoset(?:ting)?)\b/i, value: 'X-90', label: 'X-90 XLPE insulation' },
  { re: /\bv[\s-]?90\b/i, value: 'V-90', label: 'V-90 PVC insulation' },
  { re: /\b(v[\s-]?75|pvc|tps|twin\s*(?:and|&|\+)\s*earth)\b/i, value: 'V-75', label: 'V-75 PVC / TPS' },
];

const METHOD_PATTERNS: Pattern<InstallationMethodId>[] = [
  {
    re: /\b(clipped\s*direct|clipped|saddled|surface\s*(?:run|mounted)?|on\s*(?:a\s*)?surface)\b/i,
    value: 'unenclosed-surface',
    label: 'clipped direct to a surface',
  },
  {
    re: /\b(spaced|free\s*air|in\s*air|unenclosed|catenary|tray|ladder)\b/i,
    value: 'unenclosed-spaced',
    label: 'unenclosed in air, spaced',
  },
  {
    re: /\b(conduit|trunking|duct(?:ing)?|enclosed\s*in\s*(?:conduit|pipe))\b/i,
    value: 'enclosed-conduit-air',
    label: 'enclosed in conduit in air',
  },
  {
    re: /\b(completely\s*surrounded|fully\s*(?:in\s*)?insulat|buried\s*in\s*insulation|in\s*batts)\b/i,
    value: 'completely-surrounded-insulation',
    label: 'completely surrounded by thermal insulation',
  },
  {
    re: /\b(partially\s*surrounded|touching\s*insulation|under\s*insulation|over\s*(?:ceiling\s*)?joists)\b/i,
    value: 'partially-surrounded-insulation',
    label: 'partially surrounded by thermal insulation',
  },
  {
    re: /\b(in\s*(?:a\s*)?wall|wall\s*cavity|stud\s*wall|partition|ceiling\s*space|chase(?:d)?)\b/i,
    value: 'enclosed-wall',
    label: 'enclosed in a wall or partition',
  },
  {
    re: /\b(buried\s*direct|direct\s*buried|in\s*(?:the\s*)?ground|underground(?!\s*(?:in\s*)?conduit)|trench(?:ed)?)\b/i,
    value: 'buried-direct',
    label: 'buried direct in the ground',
  },
  {
    re: /\b(underground\s*(?:in\s*)?conduit|buried\s*conduit|in\s*(?:a\s*)?buried\s*(?:duct|pipe))\b/i,
    value: 'buried-enclosed',
    label: 'underground in conduit',
  },
];

/** Matches the first pattern whose regex hits, returning value and label. */
function matchFirst<T>(
  text: string,
  patterns: Pattern<T>[],
): { value: T; label: string; matched: string } | undefined {
  for (const p of patterns) {
    const m = p.re.exec(text);
    if (m) return { value: p.value, label: p.label, matched: m[0] };
  }
  return undefined;
}

/**
 * Parses a free-text circuit description.
 *
 * Ordering matters: longer, more specific units are consumed before shorter
 * ones so that "35 m" is not read as "35 mm²" and "6 mm²" is not read as "6 m".
 */
export function parseCircuitRequest(input: string): ParseResult {
  const text = ` ${input.toLowerCase().replace(/²/g, '2')} `;
  const parsed: ParsedCircuit = {};
  const understood: string[] = [];
  const unrecognised: string[] = [];

  // Track which spans of the input we have consumed, so leftovers can be
  // reported as unrecognised.
  const consumed: Array<[number, number]> = [];
  const consume = (m: RegExpExecArray | null) => {
    if (m) consumed.push([m.index, m.index + m[0].length]);
  };

  // -- current -------------------------------------------------------------
  // "32 A", "32amp", "32 amps". Excludes "mA".
  const currentRe = /(?<![a-z0-9.])(\d+(?:\.\d+)?)\s*(?:a|amp|amps|ampere|amperes)(?![a-z])/i;
  const currentMatch = currentRe.exec(text);
  if (currentMatch) {
    parsed.designCurrent = parseFloat(currentMatch[1]);
    understood.push(`Design current: ${parsed.designCurrent} A`);
    consume(currentMatch);
  }

  // -- power, as an alternative to current ---------------------------------
  const powerRe = /(?<![a-z0-9.])(\d+(?:\.\d+)?)\s*(kw|kilowatt|w|watt)s?(?![a-z])/i;
  const powerMatch = powerRe.exec(text);
  if (powerMatch) {
    const raw = parseFloat(powerMatch[1]);
    parsed.powerW = /^k/i.test(powerMatch[2]) ? raw * 1000 : raw;
    understood.push(`Connected power: ${parsed.powerW} W`);
    consume(powerMatch);
  }

  // -- conductor size, before length so "mm" is not read as "m" ------------
  const sizeRe = /(?<![a-z0-9.])(\d+(?:\.\d+)?)\s*mm2?(?![a-z])/i;
  const sizeMatch = sizeRe.exec(text);
  if (sizeMatch) {
    understood.push(`Conductor size mentioned: ${sizeMatch[1]} mm²`);
    consume(sizeMatch);
  }

  // -- length --------------------------------------------------------------
  const lengthRe = /(?<![a-z0-9.])(\d+(?:\.\d+)?)\s*(?:m|metre|meter|metres|meters)(?![a-z])/i;
  const lengthMatch = lengthRe.exec(text);
  if (lengthMatch) {
    parsed.length = parseFloat(lengthMatch[1]);
    understood.push(`Cable length: ${parsed.length} m`);
    consume(lengthMatch);
  }

  // -- length basis --------------------------------------------------------
  const oneWayRe = /\b(one[\s-]*way|single[\s-]*way|route\s*length|run\s*length)\b/i;
  const totalRe = /\b(total\s*(?:circuit\s*)?length|there\s*and\s*back|loop\s*length|both\s*ways?)\b/i;
  const oneWayMatch = oneWayRe.exec(text);
  const totalMatch = totalRe.exec(text);
  if (oneWayMatch) {
    parsed.lengthBasis = 'one-way';
    understood.push('Length measured one-way');
    consume(oneWayMatch);
  } else if (totalMatch) {
    parsed.lengthBasis = 'total-circuit';
    understood.push('Length measured as total circuit length');
    consume(totalMatch);
  }

  // -- voltage -------------------------------------------------------------
  const voltageRe = /(?<![a-z0-9.])(\d{2,4})\s*(?:v|volt|volts)(?![a-z])/i;
  const voltageMatch = voltageRe.exec(text);
  if (voltageMatch) {
    parsed.voltage = parseFloat(voltageMatch[1]);
    understood.push(`Supply voltage: ${parsed.voltage} V`);
    consume(voltageMatch);
  }

  // -- ambient temperature -------------------------------------------------
  const tempRe = /(?<![a-z0-9.])(\d{1,3})\s*(?:°\s*c|deg(?:rees)?\s*c?|c\b)/i;
  const tempMatch = tempRe.exec(text);
  if (tempMatch) {
    const t = parseFloat(tempMatch[1]);
    // Guard against reading a "C" curve designation or a stray number as a
    // temperature.
    if (t >= -10 && t <= 100) {
      parsed.ambientC = t;
      understood.push(`Ambient temperature: ${t} °C`);
      consume(tempMatch);
    }
  }

  // -- grouping ------------------------------------------------------------
  const groupRe = /(?<![a-z0-9.])(\d+)\s*(?:circuits?|cables?)\s*(?:in\s*)?(?:a\s*)?(?:group|bunch|together|grouped|bunched)?/i;
  const groupedWordRe = /\b(grouped|bunched)\s*(?:with\s*)?(\d+)\b/i;
  const groupedWordMatch = groupedWordRe.exec(text);
  const groupMatch = groupRe.exec(text);
  if (groupedWordMatch) {
    parsed.circuitsInGroup = parseInt(groupedWordMatch[2], 10) + 1;
    understood.push(`Grouped with ${groupedWordMatch[2]} other circuits`);
    consume(groupedWordMatch);
  } else if (groupMatch && /group|bunch|together/i.test(groupMatch[0])) {
    parsed.circuitsInGroup = parseInt(groupMatch[1], 10);
    understood.push(`${parsed.circuitsInGroup} circuits in the group`);
    consume(groupMatch);
  }

  // -- power factor --------------------------------------------------------
  const pfRe = /\b(?:pf|power\s*factor)\s*(?:of\s*|=\s*)?(0?\.\d+|1(?:\.0+)?)\b/i;
  const pfMatch = pfRe.exec(text);
  if (pfMatch) {
    parsed.powerFactor = parseFloat(pfMatch[1]);
    understood.push(`Power factor: ${parsed.powerFactor}`);
    consume(pfMatch);
  }

  // -- categorical fields --------------------------------------------------
  const phase = matchFirst(text, PHASE_PATTERNS);
  if (phase) {
    parsed.phase = phase.value;
    parsed.loadedConductors = phase.value === 'three' ? 3 : 2;
    understood.push(`Supply: ${phase.label}`);
  }

  const material = matchFirst(text, MATERIAL_PATTERNS);
  if (material) {
    parsed.material = material.value;
    understood.push(`Conductor: ${material.label}`);
  }

  const insulation = matchFirst(text, INSULATION_PATTERNS);
  if (insulation) {
    parsed.insulation = insulation.value;
    understood.push(`Insulation: ${insulation.label}`);
  }

  const method = matchFirst(text, METHOD_PATTERNS);
  if (method) {
    parsed.method = method.value;
    understood.push(`Installation: ${method.label}`);
  }

  // -- derive voltage from phase where not stated --------------------------
  if (parsed.voltage === undefined && parsed.phase !== undefined) {
    parsed.voltage =
      parsed.phase === 'three'
        ? NOMINAL_VOLTAGES.threePhase
        : NOMINAL_VOLTAGES.singlePhase;
  }

  // -- what is still needed ------------------------------------------------
  const missing: MissingField[] = [];
  if (parsed.designCurrent === undefined) missing.push('designCurrent');
  if (parsed.phase === undefined) missing.push('phase');
  if (parsed.length === undefined) missing.push('length');
  // Length basis is only worth asking about once we know there IS a length.
  if (parsed.length !== undefined && parsed.lengthBasis === undefined) {
    missing.push('lengthBasis');
  }
  if (parsed.material === undefined) missing.push('material');
  if (parsed.insulation === undefined) missing.push('insulation');
  if (parsed.method === undefined) missing.push('method');
  if (parsed.ambientC === undefined) missing.push('ambientC');
  if (parsed.circuitsInGroup === undefined) missing.push('circuitsInGroup');

  // -- leftovers -----------------------------------------------------------
  const words = input.split(/[\s,;]+/).filter(Boolean);
  for (const w of words) {
    const lower = w.toLowerCase();
    if (/^\d+(\.\d+)?$/.test(lower)) continue;
    if (understood.some((u) => u.toLowerCase().includes(lower))) continue;
    if (
      /^(a|amp|amps|m|mm|mm2|v|volts?|circuit|circuits|cable|and|the|of|to|for|with|in|on|at|is|kw|w|c)$/i.test(
        lower,
      )
    ) {
      continue;
    }
    const stillMatches =
      PHASE_PATTERNS.some((p) => p.re.test(lower)) ||
      MATERIAL_PATTERNS.some((p) => p.re.test(lower)) ||
      INSULATION_PATTERNS.some((p) => p.re.test(lower)) ||
      METHOD_PATTERNS.some((p) => p.re.test(lower));
    if (!stillMatches && lower.length > 2) unrecognised.push(w);
  }

  return { parsed, missing, understood, unrecognised };
}

/** Question text and options for each field the parser could not fill. */
export const MISSING_FIELD_PROMPTS: Record<
  MissingField,
  { question: string; hint?: string }
> = {
  designCurrent: {
    question: 'What is the design current?',
    hint: 'The load current the circuit must carry, in amperes.',
  },
  phase: { question: 'Single phase or three phase?' },
  length: { question: 'How long is the cable run?' },
  lengthBasis: {
    question: 'Is that the one-way run length or the total circuit length?',
    hint: 'One-way is switchboard to load. Total is there and back. Getting this ' +
      'wrong doubles or halves the voltage drop.',
  },
  material: { question: 'Copper or aluminium?' },
  insulation: { question: 'What insulation type?' },
  method: { question: 'How is the cable installed?' },
  ambientC: {
    question: 'What is the ambient temperature?',
    hint: 'Air temperature around the cable, or soil temperature if buried. ' +
      'Roof spaces in Australia routinely reach 50–60 °C.',
  },
  circuitsInGroup: {
    question: 'How many circuits are grouped together?',
    hint: 'Count this circuit too. Enter 1 if it runs on its own.',
  },
};

/** Options offered for the categorical fields, for building the follow-up UI. */
export const FIELD_OPTIONS = {
  phase: [
    { value: 'single' as PhaseConfig, label: 'Single phase' },
    { value: 'three' as PhaseConfig, label: 'Three phase' },
  ],
  material: [
    { value: 'copper' as ConductorMaterial, label: 'Copper' },
    { value: 'aluminium' as ConductorMaterial, label: 'Aluminium' },
  ],
  insulation: [
    { value: 'V-75' as InsulationType, label: 'V-75 PVC / TPS' },
    { value: 'V-90' as InsulationType, label: 'V-90 PVC' },
    { value: 'X-90' as InsulationType, label: 'X-90 XLPE' },
  ],
  lengthBasis: [
    { value: 'one-way' as LengthBasis, label: 'One-way run length' },
    { value: 'total-circuit' as LengthBasis, label: 'Total circuit length' },
  ],
  method: INSTALLATION_METHODS.map((m) => ({ value: m.id, label: m.name })),
} as const;
