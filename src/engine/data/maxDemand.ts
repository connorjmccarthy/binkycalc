/**
 * Maximum demand load groups and diversity rules (brief §2).
 *
 * ---------------------------------------------------------------------------
 * DATA PROVENANCE — READ docs/DATA_VERIFICATION.md
 * ---------------------------------------------------------------------------
 * AS/NZS 3000:2018 Appendix C, Table C1 gives the maximum demand diversity
 * rules for each load group and installation type. That table is copyright
 * Standards Australia and is NOT reproduced here.
 *
 * What IS here is a DECLARATIVE ENCODING of the *shape* of those rules — a
 * small rule language (staircase, percentage, largest-plus-remainder, per
 * dwelling) plus placeholder coefficients. The engine interprets the rules; it
 * hard-codes none of them. That means verifying the app against the Standard is
 * a matter of checking numbers in this one file, not auditing calculation code.
 *
 * Every rule set below is `unverified`. Replace the coefficients with the
 * figures from a legally obtained copy of AS/NZS 3000 Table C1 and flip the
 * status before release.
 * ---------------------------------------------------------------------------
 */

import type { Dataset } from '../types';
import { AS_NZS_3000_2018, ref } from '../standards';

export type InstallationType =
  | 'single-domestic'
  | 'multiple-domestic'
  | 'commercial';

export const INSTALLATION_TYPE_LABELS: Record<InstallationType, string> = {
  'single-domestic': 'Single domestic installation',
  'multiple-domestic': 'Multiple domestic (blocks of living units)',
  commercial: 'Commercial / industrial installation',
};

/** How a load group is quantified by the user. */
export type LoadUnit =
  | 'points' // discrete outlets or lamps
  | 'watts' // connected power
  | 'amps'; // connected current

/**
 * The rule language.
 *
 * staircase        first N units draw `firstAmps`, each further block of
 *                  `blockSize` units (or part thereof) adds `blockAmps`.
 * percentage       demand is `percent` of the connected load.
 * largest-plus     100% of the largest appliance plus `percent` of the rest.
 * fixed            a fixed number of amps regardless of quantity.
 * per-dwelling     amps per dwelling, from a table indexed by dwelling count.
 * full             100% of connected load (no diversity).
 */
export type DemandRule =
  | {
      kind: 'staircase';
      firstCount: number;
      firstAmps: number;
      blockSize: number;
      blockAmps: number;
    }
  | { kind: 'percentage'; percent: number; minimumAmps?: number }
  | { kind: 'largest-plus'; percent: number }
  | { kind: 'fixed'; amps: number }
  | { kind: 'per-dwelling'; table: ReadonlyArray<readonly [number, number]> }
  | { kind: 'full' };

export interface LoadGroup {
  /** Table C1 load group letter. */
  id: string;
  name: string;
  description: string;
  unit: LoadUnit;
  /** Rule per installation type. A missing entry means "not applicable". */
  rules: Partial<Record<InstallationType, DemandRule>>;
  /** Whether this group is normally connected across all phases. */
  balancedAcrossPhases?: boolean;
  /** Extra guidance shown next to the input. */
  hint?: string;
}

/**
 * PLACEHOLDER COEFFICIENTS. See the file header — these are not the Standard's
 * numbers and must be replaced before release.
 */
const LOAD_GROUPS: LoadGroup[] = [
  {
    id: 'A',
    name: 'Lighting',
    description: 'Lighting points, including illuminated exit and emergency fittings.',
    unit: 'points',
    hint: 'Count lighting points, not luminaires on a track.',
    rules: {
      'single-domestic': {
        kind: 'staircase',
        firstCount: 20,
        firstAmps: 3,
        blockSize: 20,
        blockAmps: 2,
      },
      'multiple-domestic': {
        kind: 'staircase',
        firstCount: 20,
        firstAmps: 3,
        blockSize: 20,
        blockAmps: 2,
      },
      commercial: { kind: 'percentage', percent: 100 },
    },
  },
  {
    id: 'B',
    name: 'Socket outlets up to 10 A',
    description: 'General purpose outlets rated 10 A or less.',
    unit: 'points',
    hint: 'A double GPO counts as two points.',
    rules: {
      'single-domestic': {
        kind: 'staircase',
        firstCount: 20,
        firstAmps: 10,
        blockSize: 20,
        blockAmps: 5,
      },
      'multiple-domestic': {
        kind: 'staircase',
        firstCount: 20,
        firstAmps: 10,
        blockSize: 20,
        blockAmps: 5,
      },
      commercial: {
        kind: 'staircase',
        firstCount: 20,
        firstAmps: 15,
        blockSize: 20,
        blockAmps: 10,
      },
    },
  },
  {
    id: 'B2',
    name: 'Socket outlets above 10 A',
    description: 'Socket outlets rated above 10 A, e.g. 15 A, 20 A and 32 A outlets.',
    unit: 'amps',
    hint: 'Enter the total connected current of these outlets.',
    rules: {
      'single-domestic': { kind: 'largest-plus', percent: 50 },
      'multiple-domestic': { kind: 'largest-plus', percent: 50 },
      commercial: { kind: 'largest-plus', percent: 75 },
    },
  },
  {
    id: 'C',
    name: 'Cooking appliances',
    description: 'Ranges, ovens, cooktops and other fixed cooking appliances.',
    unit: 'watts',
    hint: 'Enter total connected watts of all cooking appliances.',
    rules: {
      'single-domestic': { kind: 'percentage', percent: 50 },
      'multiple-domestic': { kind: 'percentage', percent: 50 },
      commercial: { kind: 'percentage', percent: 75 },
    },
  },
  {
    id: 'D',
    name: 'Fixed water heaters',
    description: 'Storage and instantaneous water heaters permanently connected.',
    unit: 'watts',
    hint: 'Off-peak controlled load may be excluded — check with the supply authority.',
    rules: {
      'single-domestic': { kind: 'full' },
      'multiple-domestic': { kind: 'percentage', percent: 75 },
      commercial: { kind: 'full' },
    },
  },
  {
    id: 'E',
    name: 'Fixed space heating',
    description: 'Permanently connected resistive space heating.',
    unit: 'watts',
    rules: {
      'single-domestic': { kind: 'percentage', percent: 75 },
      'multiple-domestic': { kind: 'percentage', percent: 75 },
      commercial: { kind: 'full' },
    },
  },
  {
    id: 'F',
    name: 'Air conditioning',
    description: 'Fixed air conditioning and heat pump equipment.',
    unit: 'amps',
    hint: 'Enter the total connected current from the equipment nameplates.',
    rules: {
      'single-domestic': { kind: 'percentage', percent: 75 },
      'multiple-domestic': { kind: 'percentage', percent: 75 },
      commercial: { kind: 'full' },
    },
  },
  {
    id: 'G',
    name: 'Motors',
    description: 'Motors other than those forming part of another load group.',
    unit: 'amps',
    hint: 'Use full load current from the nameplate, not starting current.',
    rules: {
      'single-domestic': { kind: 'largest-plus', percent: 50 },
      'multiple-domestic': { kind: 'largest-plus', percent: 50 },
      commercial: { kind: 'largest-plus', percent: 75 },
    },
  },
  {
    id: 'H',
    name: 'Other fixed appliances above 10 A',
    description:
      'Permanently connected appliances not covered by another group, e.g. ' +
      'spa pumps, sauna heaters, commercial refrigeration.',
    unit: 'amps',
    rules: {
      'single-domestic': { kind: 'largest-plus', percent: 50 },
      'multiple-domestic': { kind: 'largest-plus', percent: 50 },
      commercial: { kind: 'largest-plus', percent: 75 },
    },
  },
  {
    id: 'J',
    name: 'Electric vehicle supply equipment',
    description:
      'EV chargers. Where load management is fitted, use the managed maximum ' +
      'current rather than the sum of the charger ratings.',
    unit: 'amps',
    hint: 'With dynamic load management, enter the managed limit.',
    rules: {
      'single-domestic': { kind: 'full' },
      'multiple-domestic': { kind: 'largest-plus', percent: 75 },
      commercial: { kind: 'largest-plus', percent: 75 },
    },
  },
];

export const MAX_DEMAND_RULES: Dataset<LoadGroup[]> = {
  id: 'max-demand-c1',
  title: 'Maximum demand diversity rules by load group',
  status: 'unverified',
  ref: ref(
    AS_NZS_3000_2018,
    'Appendix C, Table C1',
    'Maximum demand — diversity factors',
  ),
  provenance:
    'A declarative encoding of the SHAPE of Table C1 with PLACEHOLDER ' +
    'coefficients. Not transcribed from the Standard. Replace the coefficients ' +
    'with licensed values and set status to "verified" before release. ' +
    'See docs/DATA_VERIFICATION.md.',
  data: LOAD_GROUPS,
};

export function loadGroups(): LoadGroup[] {
  return LOAD_GROUPS;
}

export function loadGroupById(id: string): LoadGroup | undefined {
  return LOAD_GROUPS.find((g) => g.id === id);
}

/** Groups applicable to a given installation type. */
export function loadGroupsFor(type: InstallationType): LoadGroup[] {
  return LOAD_GROUPS.filter((g) => g.rules[type] !== undefined);
}

/**
 * Amps per dwelling for blocks of living units, indexed by number of dwellings.
 * PLACEHOLDER — see file header.
 */
export const AMPS_PER_DWELLING: ReadonlyArray<readonly [number, number]> = [
  [1, 40],
  [2, 35],
  [3, 32],
  [4, 30],
  [5, 28],
  [6, 26],
  [10, 22],
  [15, 20],
  [20, 18],
  [30, 16],
  [40, 15],
  [60, 14],
  [100, 13],
];

export const PER_DWELLING_TABLE: Dataset<typeof AMPS_PER_DWELLING> = {
  id: 'max-demand-per-dwelling',
  title: 'Maximum demand per dwelling for blocks of living units (A)',
  status: 'unverified',
  ref: ref(AS_NZS_3000_2018, 'Appendix C, Table C2'),
  provenance:
    'PLACEHOLDER values showing the expected decreasing shape. Replace with ' +
    'licensed AS/NZS 3000 figures before release.',
  data: AMPS_PER_DWELLING,
};
