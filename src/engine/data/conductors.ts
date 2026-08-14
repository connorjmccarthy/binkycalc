/**
 * Conductor physical data.
 *
 * ---------------------------------------------------------------------------
 * DATA PROVENANCE — READ docs/DATA_VERIFICATION.md BEFORE RELEASE
 * ---------------------------------------------------------------------------
 * DC resistance at 20 °C is taken from IEC 60228 (adopted in Australia as
 * AS/NZS 1125) maximum conductor resistance for Class 2 stranded conductors.
 * Those figures are a published international standard and are marked
 * `verified`.
 *
 * Reactance values are typical multicore-cable values and are marked
 * `illustrative`: they must be replaced with the figures from the licensed copy
 * of AS/NZS 3008.1.1 Table 30/31 before release. Their effect on voltage drop
 * is small for sizes up to ~35 mm² (R dominates) and significant above that.
 * ---------------------------------------------------------------------------
 */

import type { ConductorMaterial, Dataset } from '../types';
import { AS_NZS_3008_1_1_2017, IEC_60228, ref } from '../standards';

/** Standard metric conductor cross-sectional areas used in Australia (mm²). */
export const STANDARD_SIZES_MM2 = [
  1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400, 500, 630,
] as const;

export type ConductorSize = (typeof STANDARD_SIZES_MM2)[number];

/** Temperature coefficient of resistance at 20 °C, per °C. */
export const TEMP_COEFFICIENT: Record<ConductorMaterial, number> = {
  copper: 0.00393,
  aluminium: 0.00403,
};

/** Maximum DC resistance at 20 °C, Ω/km, plain (non-coated) Class 2 stranded. */
const R20_COPPER: Record<number, number> = {
  1: 18.1,
  1.5: 12.1,
  2.5: 7.41,
  4: 4.61,
  6: 3.08,
  10: 1.83,
  16: 1.15,
  25: 0.727,
  35: 0.524,
  50: 0.387,
  70: 0.268,
  95: 0.193,
  120: 0.153,
  150: 0.124,
  185: 0.0991,
  240: 0.0754,
  300: 0.0601,
  400: 0.047,
  500: 0.0366,
  630: 0.0283,
};

/** Aluminium is not manufactured below 16 mm² for these applications. */
const R20_ALUMINIUM: Record<number, number> = {
  16: 1.91,
  25: 1.2,
  35: 0.868,
  50: 0.641,
  70: 0.443,
  95: 0.32,
  120: 0.253,
  150: 0.206,
  185: 0.164,
  240: 0.125,
  300: 0.1,
  400: 0.0778,
  500: 0.0605,
  630: 0.0469,
};

export const RESISTANCE_20C: Dataset<Record<ConductorMaterial, Record<number, number>>> = {
  id: 'r20',
  title: 'Conductor DC resistance at 20 °C (Ω/km)',
  status: 'verified',
  ref: ref(IEC_60228, 'Table 2 — Class 2 stranded conductors'),
  provenance:
    'Maximum DC resistance of plain (uncoated) Class 2 stranded conductors from ' +
    'IEC 60228, adopted in Australia as AS/NZS 1125. Public standard values.',
  data: { copper: R20_COPPER, aluminium: R20_ALUMINIUM },
};

/**
 * Typical AC reactance for multicore cables at 50 Hz, Ω/km per conductor.
 * ILLUSTRATIVE — replace with AS/NZS 3008.1.1 tabulated values before release.
 */
const REACTANCE: Record<number, number> = {
  1: 0.124,
  1.5: 0.116,
  2.5: 0.108,
  4: 0.101,
  6: 0.0955,
  10: 0.0861,
  16: 0.0817,
  25: 0.0813,
  35: 0.0783,
  50: 0.0779,
  70: 0.0751,
  95: 0.0762,
  120: 0.074,
  150: 0.0745,
  185: 0.0742,
  240: 0.0752,
  300: 0.075,
  400: 0.0742,
  500: 0.0752,
  630: 0.075,
};

export const REACTANCE_50HZ: Dataset<Record<number, number>> = {
  id: 'x50',
  title: 'Conductor AC reactance at 50 Hz, multicore (Ω/km)',
  status: 'illustrative',
  ref: ref(AS_NZS_3008_1_1_2017, 'Tables 30–34', 'Cable reactance'),
  provenance:
    'Typical multicore-cable reactance values. NOT taken from the Standard. ' +
    'Must be replaced with licensed AS/NZS 3008.1.1 values before release. ' +
    'Dominated by resistance for sizes up to about 35 mm².',
  data: REACTANCE,
};

/** Sizes available for a given conductor material. */
export function sizesFor(material: ConductorMaterial): number[] {
  const table = material === 'copper' ? R20_COPPER : R20_ALUMINIUM;
  return Object.keys(table)
    .map(Number)
    .sort((a, b) => a - b);
}

export function hasSize(material: ConductorMaterial, size: number): boolean {
  const table = material === 'copper' ? R20_COPPER : R20_ALUMINIUM;
  return Object.prototype.hasOwnProperty.call(table, size);
}

/** DC resistance at 20 °C for one conductor, Ω/km. Throws for unknown sizes. */
export function resistance20C(material: ConductorMaterial, size: number): number {
  const table = material === 'copper' ? R20_COPPER : R20_ALUMINIUM;
  const r = table[size];
  if (r === undefined) {
    throw new Error(`No resistance data for ${size} mm² ${material}`);
  }
  return r;
}

/**
 * Conductor resistance corrected to an operating temperature, Ω/km.
 *
 *   R(t) = R20 × [1 + α20 × (t − 20)]
 *
 * AS/NZS 3008.1.1 tabulates voltage drop at the conductor's normal operating
 * temperature (75 °C for V-75, 90 °C for V-90/X-90), so that is the default
 * used by the voltage-drop calculator.
 */
export function resistanceAt(
  material: ConductorMaterial,
  size: number,
  operatingTempC: number,
): number {
  const r20 = resistance20C(material, size);
  return r20 * (1 + TEMP_COEFFICIENT[material] * (operatingTempC - 20));
}

/** AC reactance for one conductor, Ω/km. Falls back to the nearest tabulated size. */
export function reactance(size: number): number {
  const direct = REACTANCE[size];
  if (direct !== undefined) return direct;
  const sizes = Object.keys(REACTANCE).map(Number);
  const nearest = sizes.reduce((best, s) =>
    Math.abs(s - size) < Math.abs(best - size) ? s : best,
  );
  return REACTANCE[nearest];
}

/** The next standard size up from `size`, or undefined if none exists. */
export function nextSizeUp(
  material: ConductorMaterial,
  size: number,
): number | undefined {
  return sizesFor(material).find((s) => s > size);
}
