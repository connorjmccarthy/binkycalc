/**
 * Conduit and cable dimensional data for the space factor calculation.
 *
 * PROVENANCE: nominal conduit sizes and internal diameters are manufacturer
 * catalogue values for rigid PVC conduit to AS/NZS 2053 and are marked
 * `illustrative` — different manufacturers and duties (medium/heavy) differ.
 * Cable overall diameters are typical TPS/V-90 values and are also
 * `illustrative`. Both must be replaced with the actual product data for the
 * cable and conduit being installed.
 */

import type { Dataset, InsulationType } from '../types';
import { AS_NZS_3000_2018, ref } from '../standards';

export interface ConduitSize {
  /** Nominal size, mm. */
  nominal: number;
  /** Internal diameter, mm. */
  internalDiameter: number;
  label: string;
}

const CONDUIT_SIZES: ConduitSize[] = [
  { nominal: 16, internalDiameter: 12.6, label: '16 mm' },
  { nominal: 20, internalDiameter: 16.6, label: '20 mm' },
  { nominal: 25, internalDiameter: 21.4, label: '25 mm' },
  { nominal: 32, internalDiameter: 27.8, label: '32 mm' },
  { nominal: 40, internalDiameter: 35.4, label: '40 mm' },
  { nominal: 50, internalDiameter: 44.3, label: '50 mm' },
  { nominal: 63, internalDiameter: 56.5, label: '63 mm' },
  { nominal: 80, internalDiameter: 72.1, label: '80 mm' },
  { nominal: 100, internalDiameter: 91.4, label: '100 mm' },
  { nominal: 150, internalDiameter: 138.0, label: '150 mm' },
];

export const CONDUIT_TABLE: Dataset<ConduitSize[]> = {
  id: 'conduit-sizes',
  title: 'Rigid PVC conduit internal diameters',
  status: 'illustrative',
  ref: ref(AS_NZS_3000_2018, 'Clause 3.10', 'Wiring enclosures'),
  provenance:
    'Typical medium-duty rigid PVC conduit internal diameters to AS/NZS 2053. ' +
    'Confirm against the manufacturer data sheet for the product being used.',
  data: CONDUIT_SIZES,
};

export function conduitSizes(): ConduitSize[] {
  return CONDUIT_SIZES;
}

/**
 * Typical overall cable diameters, mm, keyed by conductor size.
 * `single` is a single insulated conductor; `flat2c`/`flat3c` are flat TPS with
 * an earth; `circular` is a circular multicore.
 */
export interface CableDimension {
  single: number;
  flat2c?: number;
  flat3c?: number;
  circular?: number;
}

const CABLE_OD_V90: Record<number, CableDimension> = {
  1: { single: 2.7, flat2c: 8.4, flat3c: 9.4, circular: 8.0 },
  1.5: { single: 3.0, flat2c: 9.2, flat3c: 10.4, circular: 8.8 },
  2.5: { single: 3.6, flat2c: 10.8, flat3c: 12.2, circular: 10.4 },
  4: { single: 4.2, flat2c: 12.4, flat3c: 14.0, circular: 12.0 },
  6: { single: 4.8, flat2c: 14.0, flat3c: 15.8, circular: 13.6 },
  10: { single: 6.0, flat2c: 17.2, flat3c: 19.4, circular: 16.8 },
  16: { single: 7.0, flat2c: 20.0, flat3c: 22.6, circular: 19.6 },
  25: { single: 8.8, circular: 24.0 },
  35: { single: 10.0, circular: 27.0 },
  50: { single: 11.6, circular: 31.0 },
  70: { single: 13.4, circular: 36.0 },
  95: { single: 15.4, circular: 41.0 },
  120: { single: 17.0, circular: 45.0 },
  150: { single: 18.8, circular: 50.0 },
  185: { single: 21.0, circular: 56.0 },
  240: { single: 23.8, circular: 63.0 },
  300: { single: 26.4, circular: 70.0 },
  400: { single: 30.0, circular: 78.0 },
  500: { single: 33.4, circular: 87.0 },
  630: { single: 37.6, circular: 97.0 },
};

export const CABLE_DIAMETER_TABLE: Dataset<Record<number, CableDimension>> = {
  id: 'cable-od',
  title: 'Typical cable overall diameters (mm)',
  status: 'illustrative',
  ref: ref(AS_NZS_3000_2018, 'Clause 3.10.2', 'Space factor'),
  provenance:
    'Typical V-90 PVC insulated/sheathed cable overall diameters. Manufacturer ' +
    'data varies. Use the actual cable data sheet for a final design.',
  data: CABLE_OD_V90,
};

export type CableForm = 'single' | 'flat2c' | 'flat3c' | 'circular';

export const CABLE_FORM_LABELS: Record<CableForm, string> = {
  single: 'Single insulated conductor',
  flat2c: 'Flat 2-core + earth (TPS)',
  flat3c: 'Flat 3-core + earth',
  circular: 'Circular multicore',
};

/** Overall diameter, mm, or undefined when that form is not made in that size. */
export function cableDiameter(
  size: number,
  form: CableForm,
  _insulation: InsulationType = 'V-90',
): number | undefined {
  return CABLE_OD_V90[size]?.[form];
}

/**
 * Maximum permitted space factor (cross-sectional area of cables ÷ internal
 * area of the enclosure) for a straight run.
 *
 * AS/NZS 3000 Clause 3.10.2 works in terms of the cables being able to be drawn
 * in and withdrawn without damage; 40% is the long-standing industry design
 * figure, reducing for runs with bends. These are DESIGN GUIDANCE values, not
 * verbatim Standard requirements, and are labelled as such in the UI.
 */
export const SPACE_FACTOR_LIMITS = {
  straight: { limit: 0.4, label: 'Straight run, no bends' },
  oneBend: { limit: 0.35, label: 'One bend' },
  twoBends: { limit: 0.3, label: 'Two bends' },
  threeBends: { limit: 0.25, label: 'Three or more bends' },
} as const;

export type ConduitRunType = keyof typeof SPACE_FACTOR_LIMITS;
