/**
 * Derating (rating factor) tables.
 *
 * PROVENANCE: placeholder values shaped like the AS/NZS 3008.1.1 tables.
 * Marked `unverified` — see docs/DATA_VERIFICATION.md.
 */

import type { Dataset, InsulationType } from '../types';
import { AS_NZS_3008_1_1_2017, ref } from '../standards';
import { interpolate, stepLookup } from '../units';

/**
 * Ambient AIR temperature rating factors, keyed by insulation class.
 * Base ambient 30 °C. Entries are [ambient °C, factor].
 */
const AMBIENT_AIR: Record<InsulationType, ReadonlyArray<readonly [number, number]>> = {
  'V-75': [
    [10, 1.15], [15, 1.12], [20, 1.08], [25, 1.04], [30, 1.0], [35, 0.96],
    [40, 0.91], [45, 0.87], [50, 0.82], [55, 0.76], [60, 0.71], [65, 0.65],
    [70, 0.58], [75, 0.5],
  ],
  'V-90': [
    [10, 1.12], [15, 1.09], [20, 1.06], [25, 1.03], [30, 1.0], [35, 0.97],
    [40, 0.93], [45, 0.89], [50, 0.86], [55, 0.82], [60, 0.77], [65, 0.73],
    [70, 0.68], [75, 0.63], [80, 0.58], [85, 0.5],
  ],
  'X-90': [
    [10, 1.12], [15, 1.09], [20, 1.06], [25, 1.03], [30, 1.0], [35, 0.97],
    [40, 0.93], [45, 0.89], [50, 0.86], [55, 0.82], [60, 0.77], [65, 0.73],
    [70, 0.68], [75, 0.63], [80, 0.58], [85, 0.5],
  ],
};

/** Soil temperature rating factors for buried cables. Base soil temp 25 °C. */
const AMBIENT_SOIL: Record<InsulationType, ReadonlyArray<readonly [number, number]>> = {
  'V-75': [
    [10, 1.11], [15, 1.07], [20, 1.04], [25, 1.0], [30, 0.96], [35, 0.92],
    [40, 0.87], [45, 0.82], [50, 0.77],
  ],
  'V-90': [
    [10, 1.09], [15, 1.06], [20, 1.03], [25, 1.0], [30, 0.97], [35, 0.93],
    [40, 0.9], [45, 0.86], [50, 0.83],
  ],
  'X-90': [
    [10, 1.09], [15, 1.06], [20, 1.03], [25, 1.0], [30, 0.97], [35, 0.93],
    [40, 0.9], [45, 0.86], [50, 0.83],
  ],
};

export const AMBIENT_FACTORS: Dataset<{
  air: typeof AMBIENT_AIR;
  soil: typeof AMBIENT_SOIL;
}> = {
  id: 'derate-ambient',
  title: 'Ambient temperature rating factors',
  status: 'unverified',
  ref: ref(AS_NZS_3008_1_1_2017, 'Tables 27–29', 'Ambient temperature correction'),
  provenance:
    'Placeholder values shaped like the Standard\'s tables. Replace with ' +
    'licensed AS/NZS 3008.1.1 figures before release.',
  data: { air: AMBIENT_AIR, soil: AMBIENT_SOIL },
};

/**
 * Grouping (bunching) factors — circuits bunched and enclosed, or bunched on a
 * surface. Entries are [number of circuits, factor].
 */
const GROUPING_ENCLOSED: ReadonlyArray<readonly [number, number]> = [
  [1, 1.0], [2, 0.8], [3, 0.7], [4, 0.65], [5, 0.6], [6, 0.57], [7, 0.54],
  [8, 0.52], [9, 0.5], [10, 0.48], [12, 0.45], [14, 0.43], [16, 0.41],
  [18, 0.39], [20, 0.38],
];

/** Cables on a perforated tray or spaced on a surface cool better. */
const GROUPING_SPACED: ReadonlyArray<readonly [number, number]> = [
  [1, 1.0], [2, 0.88], [3, 0.82], [4, 0.79], [5, 0.76], [6, 0.75], [7, 0.73],
  [8, 0.72], [9, 0.71], [10, 0.7], [12, 0.69], [16, 0.68], [20, 0.67],
];

/** Multiple circuits in one buried enclosure or trench. */
const GROUPING_BURIED: ReadonlyArray<readonly [number, number]> = [
  [1, 1.0], [2, 0.8], [3, 0.7], [4, 0.65], [5, 0.6], [6, 0.57], [7, 0.54],
  [8, 0.52], [9, 0.5], [10, 0.49], [12, 0.47], [16, 0.44], [20, 0.42],
];

export type GroupingArrangement = 'enclosed' | 'spaced' | 'buried';

export const GROUPING_FACTORS: Dataset<Record<GroupingArrangement, typeof GROUPING_ENCLOSED>> = {
  id: 'derate-grouping',
  title: 'Grouping (bunching) rating factors',
  status: 'unverified',
  ref: ref(AS_NZS_3008_1_1_2017, 'Tables 22–26', 'Grouping of circuits'),
  provenance:
    'Placeholder values shaped like the Standard\'s tables. Replace with ' +
    'licensed AS/NZS 3008.1.1 figures before release.',
  data: {
    enclosed: GROUPING_ENCLOSED,
    spaced: GROUPING_SPACED,
    buried: GROUPING_BURIED,
  },
};

/** Depth-of-burial factors, [depth m, factor]. Reference depth 0.5 m. */
const DEPTH_FACTORS: ReadonlyArray<readonly [number, number]> = [
  [0.5, 1.0], [0.7, 0.98], [0.8, 0.97], [1.0, 0.95], [1.25, 0.93],
  [1.5, 0.92], [2.0, 0.9], [2.5, 0.89], [3.0, 0.88],
];

/** Soil thermal resistivity factors, [K·m/W, factor]. Reference 1.2 K·m/W. */
const SOIL_RESISTIVITY_FACTORS: ReadonlyArray<readonly [number, number]> = [
  [0.5, 1.25], [0.7, 1.17], [0.8, 1.11], [1.0, 1.05], [1.2, 1.0],
  [1.5, 0.94], [2.0, 0.87], [2.5, 0.82], [3.0, 0.77],
];

export const BURIAL_FACTORS: Dataset<{
  depth: typeof DEPTH_FACTORS;
  soil: typeof SOIL_RESISTIVITY_FACTORS;
}> = {
  id: 'derate-burial',
  title: 'Depth of burial and soil thermal resistivity factors',
  status: 'unverified',
  ref: ref(AS_NZS_3008_1_1_2017, 'Tables 25–26', 'Underground installation'),
  provenance:
    'Placeholder values shaped like the Standard\'s tables. Replace with ' +
    'licensed AS/NZS 3008.1.1 figures before release.',
  data: { depth: DEPTH_FACTORS, soil: SOIL_RESISTIVITY_FACTORS },
};

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

export interface FactorLookup {
  factor: number;
  /** True when the input fell outside the table and was clamped. */
  clamped: boolean;
}

export function ambientFactor(
  insulation: InsulationType,
  ambientC: number,
  underground: boolean,
): FactorLookup {
  const table = underground ? AMBIENT_SOIL[insulation] : AMBIENT_AIR[insulation];
  const { y, clamped } = interpolate(table, ambientC);
  return { factor: y, clamped };
}

/**
 * Grouping factor. `circuits` is the total number of circuits in the group
 * INCLUDING the one being designed, so 1 means "not grouped".
 */
export function groupingFactor(
  arrangement: GroupingArrangement,
  circuits: number,
): FactorLookup {
  const table = GROUPING_FACTORS.data[arrangement];
  const n = Math.max(1, Math.round(circuits));
  const maxKey = table[table.length - 1][0];
  // Grouping tables are "N circuits or more" steps, not interpolated curves.
  return { factor: stepLookup(table, n), clamped: n > maxKey };
}

export function depthFactor(depthM: number): FactorLookup {
  const { y, clamped } = interpolate(DEPTH_FACTORS, depthM);
  return { factor: y, clamped };
}

export function soilResistivityFactor(resistivity: number): FactorLookup {
  const { y, clamped } = interpolate(SOIL_RESISTIVITY_FACTORS, resistivity);
  return { factor: y, clamped };
}
