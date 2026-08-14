/**
 * Installation methods and base current-carrying capacity (CCC) tables.
 *
 * ---------------------------------------------------------------------------
 * DATA PROVENANCE — CRITICAL, READ docs/DATA_VERIFICATION.md
 * ---------------------------------------------------------------------------
 * The current-carrying capacity tables in AS/NZS 3008.1.1 are copyright
 * Standards Australia and are NOT reproduced here.
 *
 * The values below are an INTERNALLY CONSISTENT PLACEHOLDER DATASET. They are
 * dimensionally sensible and monotonic so that the selection algorithm can be
 * exercised and unit-tested, but they are NOT the Standard's figures and MUST
 * NOT be relied on for design.
 *
 * Every table below is marked `status: 'unverified'`, which causes the engine
 * to attach a DATA_UNVERIFIED warning to every result that consults it, which
 * the UI renders as a blocking banner. Replacing these tables with figures
 * transcribed from a legally obtained copy of AS/NZS 3008.1.1 — and flipping
 * the status to 'verified' — is the single remaining task before this app may
 * be put in front of an electrician. See docs/DATA_VERIFICATION.md.
 * ---------------------------------------------------------------------------
 */

import type {
  ConductorMaterial,
  Dataset,
  InsulationType,
  InstallationMethod,
  InstallationMethodId,
  LoadedConductors,
} from '../types';
import { AS_NZS_3008_1_1_2017, ref } from '../standards';

export const INSTALLATION_METHODS: InstallationMethod[] = [
  {
    id: 'unenclosed-spaced',
    name: 'Unenclosed in air, spaced',
    description:
      'Cable in free air, spaced at least one cable diameter from any surface. ' +
      'Best cooling, highest rating.',
    underground: false,
    baseAmbientC: 30,
  },
  {
    id: 'unenclosed-surface',
    name: 'Unenclosed, clipped direct',
    description:
      'Cable clipped or saddled directly to a surface, or on a perforated tray. ' +
      'The usual method for surface-run TPS.',
    underground: false,
    baseAmbientC: 30,
  },
  {
    id: 'enclosed-conduit-air',
    name: 'Enclosed in conduit / trunking in air',
    description:
      'Cable inside a conduit, duct or trunking that is itself in free air.',
    underground: false,
    baseAmbientC: 30,
  },
  {
    id: 'enclosed-wall',
    name: 'Enclosed in a wall or partition',
    description:
      'Cable in a stud wall, ceiling space or masonry chase with no thermal ' +
      'insulation in contact.',
    underground: false,
    baseAmbientC: 30,
  },
  {
    id: 'partially-surrounded-insulation',
    name: 'Partially surrounded by thermal insulation',
    description:
      'Cable touching or partly covered by bulk thermal insulation, e.g. run ' +
      'across ceiling joists under batts.',
    underground: false,
    baseAmbientC: 30,
  },
  {
    id: 'completely-surrounded-insulation',
    name: 'Completely surrounded by thermal insulation',
    description:
      'Cable fully buried in bulk thermal insulation over a length exceeding ' +
      '0.5 m. Severe derating — avoid where possible.',
    underground: false,
    baseAmbientC: 30,
  },
  {
    id: 'buried-direct',
    name: 'Buried direct in ground',
    description:
      'Cable laid directly in the ground at the standard depth, in soil of the ' +
      'reference thermal resistivity.',
    underground: true,
    baseAmbientC: 25,
  },
  {
    id: 'buried-enclosed',
    name: 'Underground in conduit',
    description: 'Cable drawn into a buried conduit, duct or pipe.',
    underground: true,
    baseAmbientC: 25,
  },
];

export function getInstallationMethod(id: InstallationMethodId): InstallationMethod {
  const m = INSTALLATION_METHODS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown installation method: ${id}`);
  return m;
}

/**
 * Base current-carrying capacity, amperes, for COPPER, thermoplastic V-75
 * insulation, TWO loaded conductors, at the method's reference ambient.
 *
 * Every other combination is derived from this base by the multipliers below.
 * That derivation is a modelling convenience of this placeholder dataset — the
 * real Standard tabulates each combination independently, so when the verified
 * tables are transcribed this derivation must be replaced by direct lookups.
 */
const BASE_CCC_CU_V75_2C: Record<InstallationMethodId, Record<number, number>> = {
  'unenclosed-spaced': {
    1: 17, 1.5: 21, 2.5: 29, 4: 38, 6: 49, 10: 67, 16: 90, 25: 118, 35: 145,
    50: 175, 70: 222, 95: 270, 120: 314, 150: 361, 185: 412, 240: 487,
    300: 558, 400: 645, 500: 738, 630: 848,
  },
  'unenclosed-surface': {
    1: 15, 1.5: 19, 2.5: 26, 4: 34, 6: 44, 10: 60, 16: 80, 25: 105, 35: 129,
    50: 156, 70: 198, 95: 241, 120: 280, 150: 322, 185: 368, 240: 435,
    300: 498, 400: 576, 500: 659, 630: 757,
  },
  'enclosed-conduit-air': {
    1: 12, 1.5: 15, 2.5: 21, 4: 28, 6: 36, 10: 49, 16: 65, 25: 86, 35: 106,
    50: 129, 70: 165, 95: 200, 120: 233, 150: 267, 185: 305, 240: 361,
    300: 413, 400: 478, 500: 547, 630: 628,
  },
  'enclosed-wall': {
    1: 11, 1.5: 14, 2.5: 19, 4: 26, 6: 33, 10: 45, 16: 60, 25: 79, 35: 97,
    50: 118, 70: 150, 95: 182, 120: 211, 150: 242, 185: 277, 240: 327,
    300: 374, 400: 433, 500: 496, 630: 569,
  },
  // Thermal-insulation methods are the enclosed-wall figures with the
  // Standard's insulation derating already applied, because the Standard
  // tabulates them as separate installation columns rather than as a factor.
  'partially-surrounded-insulation': {
    1: 8, 1.5: 11, 2.5: 14, 4: 19, 6: 25, 10: 34, 16: 45, 25: 59, 35: 73,
    50: 88, 70: 112, 95: 136, 120: 158, 150: 181, 185: 208, 240: 245,
    300: 280, 400: 325, 500: 372, 630: 427,
  },
  'completely-surrounded-insulation': {
    1: 6, 1.5: 7, 2.5: 10, 4: 13, 6: 17, 10: 23, 16: 30, 25: 40, 35: 49,
    50: 59, 70: 75, 95: 91, 120: 106, 150: 121, 185: 139, 240: 164,
    300: 187, 400: 217, 500: 248, 630: 285,
  },
  'buried-direct': {
    1: 20, 1.5: 25, 2.5: 33, 4: 43, 6: 53, 10: 71, 16: 91, 25: 116, 35: 139,
    50: 165, 70: 203, 95: 242, 120: 277, 150: 313, 185: 353, 240: 409,
    300: 462, 400: 526, 500: 594, 630: 672,
  },
  'buried-enclosed': {
    1: 17, 1.5: 21, 2.5: 28, 4: 36, 6: 45, 10: 60, 16: 77, 25: 98, 35: 118,
    50: 140, 70: 172, 95: 205, 120: 235, 150: 266, 185: 300, 240: 348,
    300: 393, 400: 447, 500: 505, 630: 571,
  },
};

/**
 * Multiplier applied to the two-loaded-conductor base rating.
 * More loaded conductors in one cable means more heat and a lower rating.
 */
const CORE_COUNT_MULTIPLIER: Record<LoadedConductors, number> = {
  2: 1.0,
  3: 0.87,
  4: 0.87,
};

/**
 * Multiplier for insulation temperature class relative to V-75.
 * A higher permitted conductor temperature allows more current for the same
 * cross-section.
 */
const INSULATION_MULTIPLIER: Record<InsulationType, number> = {
  'V-75': 1.0,
  'V-90': 1.08,
  'X-90': 1.25,
};

/** Aluminium carries roughly 78% of the copper rating for the same size. */
const MATERIAL_MULTIPLIER: Record<ConductorMaterial, number> = {
  copper: 1.0,
  aluminium: 0.78,
};

/** Maximum permitted normal operating conductor temperature, °C. */
export const OPERATING_TEMP_C: Record<InsulationType, number> = {
  'V-75': 75,
  'V-90': 90,
  'X-90': 90,
};

/** Maximum permitted short-circuit conductor temperature, °C. */
export const SHORT_CIRCUIT_TEMP_C: Record<InsulationType, number> = {
  'V-75': 160,
  'V-90': 160,
  'X-90': 250,
};

export const CCC_TABLE: Dataset<typeof BASE_CCC_CU_V75_2C> = {
  id: 'ccc-base',
  title: 'Current-carrying capacity — copper, V-75, 2 loaded conductors (A)',
  status: 'unverified',
  ref: ref(
    AS_NZS_3008_1_1_2017,
    'Tables 4–21',
    'Current-carrying capacity of cables',
  ),
  provenance:
    'PLACEHOLDER DATASET — NOT the Standard\'s figures. Internally consistent ' +
    'and monotonic so that the selection algorithm can be tested. Must be ' +
    'replaced with values transcribed from a legally obtained copy of ' +
    'AS/NZS 3008.1.1 before release. See docs/DATA_VERIFICATION.md.',
  data: BASE_CCC_CU_V75_2C,
};

export interface CccQuery {
  material: ConductorMaterial;
  insulation: InsulationType;
  size: number;
  method: InstallationMethodId;
  loadedConductors: LoadedConductors;
}

/**
 * Base (untabulated-derating) current-carrying capacity in amperes, or
 * undefined when the size is not available in that material.
 */
export function baseCcc(q: CccQuery): number | undefined {
  const table = BASE_CCC_CU_V75_2C[q.method];
  const base = table?.[q.size];
  if (base === undefined) return undefined;
  if (q.material === 'aluminium' && q.size < 16) return undefined;

  const derivedCcc =
    base *
    CORE_COUNT_MULTIPLIER[q.loadedConductors] *
    INSULATION_MULTIPLIER[q.insulation] *
    MATERIAL_MULTIPLIER[q.material];

  // One decimal place: the Standard tabulates whole amps, but rounding here
  // would compound through the derating chain.
  return Math.round(derivedCcc * 10) / 10;
}

export const INSULATION_LABELS: Record<InsulationType, string> = {
  'V-75': 'V-75 PVC (thermoplastic, 75 °C)',
  'V-90': 'V-90 PVC (thermoplastic, 90 °C)',
  'X-90': 'X-90 XLPE (thermosetting, 90 °C)',
};
