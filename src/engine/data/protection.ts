/**
 * Protective device and earthing conductor data.
 *
 * PROVENANCE: the standard rating series are manufacturer/IEC preferred values
 * and are `verified`. The earthing conductor table is shaped like
 * AS/NZS 3000 Table 5.1 but is marked `unverified` pending transcription from
 * a licensed copy.
 */

import type { Dataset } from '../types';
import { AS_NZS_3000_2018, ref } from '../standards';

/** Preferred nominal ratings for miniature circuit breakers, amperes. */
export const MCB_RATINGS = [
  6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125,
] as const;

/** Preferred nominal ratings for HRC / moulded case devices, amperes. */
export const LARGE_DEVICE_RATINGS = [
  160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250,
] as const;

export const ALL_DEVICE_RATINGS: number[] = [
  ...MCB_RATINGS,
  ...LARGE_DEVICE_RATINGS,
];

/**
 * MCB tripping curves and the multiple of In at which magnetic (instantaneous)
 * tripping is guaranteed. Used by the fault-loop impedance calculator to work
 * out the maximum permitted earth fault loop impedance.
 */
export const MCB_CURVES = {
  B: { min: 3, max: 5, typical: 5, use: 'Resistive loads, long cable runs, domestic' },
  C: { min: 5, max: 10, typical: 10, use: 'General purpose, small inductive loads' },
  D: { min: 10, max: 20, typical: 20, use: 'High inrush — transformers, large motors' },
} as const;

export type McbCurve = keyof typeof MCB_CURVES;

/** Standard RCD rated residual currents, milliamperes. */
export const RCD_RATINGS_MA = [10, 30, 100, 300, 500] as const;

export const RCD_TYPES = {
  AC: 'Sinusoidal AC residual currents only.',
  A: 'AC plus pulsating DC residual currents. The general-purpose type for most final subcircuits.',
  F: 'Type A plus composite/mixed-frequency residual currents — for single-phase VSD-fed loads.',
  B: 'Type F plus smooth DC residual currents — required for some EV charging and PV installations.',
} as const;

export type RcdType = keyof typeof RCD_TYPES;

/** The next standard device rating at or above `current`. */
export function nextDeviceRating(current: number): number | undefined {
  return ALL_DEVICE_RATINGS.find((r) => r >= current);
}

/** The largest standard device rating at or below `current`. */
export function previousDeviceRating(current: number): number | undefined {
  return [...ALL_DEVICE_RATINGS].reverse().find((r) => r <= current);
}

/**
 * Minimum earthing conductor size, shaped like AS/NZS 3000 Table 5.1.
 * Entries are [active conductor mm², minimum earth conductor mm²].
 *
 * Copper active with copper earth. The Standard tabulates aluminium separately;
 * the engine applies an equivalent-conductance conversion and says so.
 */
const EARTH_SIZE_CU: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [1.5, 1.5],
  [2.5, 2.5],
  [4, 2.5],
  [6, 2.5],
  [10, 4],
  [16, 6],
  [25, 6],
  [35, 10],
  [50, 16],
  [70, 25],
  [95, 25],
  [120, 35],
  [150, 50],
  [185, 70],
  [240, 95],
  [300, 120],
  [400, 120],
  [500, 185],
  [630, 185],
];

export const EARTH_CONDUCTOR_TABLE: Dataset<typeof EARTH_SIZE_CU> = {
  id: 'earth-size',
  title: 'Minimum earthing conductor size',
  status: 'unverified',
  ref: ref(
    AS_NZS_3000_2018,
    'Table 5.1',
    'Minimum size of earthing conductors',
  ),
  provenance:
    'Shaped like AS/NZS 3000 Table 5.1 but NOT transcribed from the Standard. ' +
    'Must be verified against a legally obtained copy before release.',
  data: EARTH_SIZE_CU,
};

/**
 * Minimum earthing conductor size for a given active conductor size, mm².
 * Returns undefined when the active size is outside the table.
 */
export function minimumEarthSize(activeSizeMm2: number): number | undefined {
  const row = EARTH_SIZE_CU.find(([active]) => active >= activeSizeMm2);
  return row?.[1];
}

/**
 * Maximum permitted volt drop as a percentage of nominal supply voltage.
 * AS/NZS 3000 Clause 3.6.2 gives 5% from the point of supply to any point in
 * the installation. Sub-limits are common design practice, not Standard
 * requirements, and are labelled as such in the UI.
 */
export const VOLT_DROP_LIMITS = {
  total: {
    percent: 5,
    label: 'Total, point of supply to load (Standard requirement)',
    ref: ref(AS_NZS_3000_2018, 'Clause 3.6.2'),
  },
  consumerMains: {
    percent: 1,
    label: 'Consumer mains (common design allowance)',
    ref: ref(AS_NZS_3000_2018, 'Clause 3.6.2', 'Design practice, not a Standard sub-limit'),
  },
  submains: {
    percent: 1.5,
    label: 'Submains (common design allowance)',
    ref: ref(AS_NZS_3000_2018, 'Clause 3.6.2', 'Design practice, not a Standard sub-limit'),
  },
  finalSubcircuit: {
    percent: 2.5,
    label: 'Final subcircuit (common design allowance)',
    ref: ref(AS_NZS_3000_2018, 'Clause 3.6.2', 'Design practice, not a Standard sub-limit'),
  },
} as const;

export type VoltDropLimitId = keyof typeof VOLT_DROP_LIMITS;

/** Nominal supply voltages used in Australia. */
export const NOMINAL_VOLTAGES = {
  singlePhase: 230,
  threePhase: 400,
} as const;
