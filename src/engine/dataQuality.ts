/**
 * Data quality gate.
 *
 * The engine ships with placeholder tables in place of the copyright
 * AS/NZS 3008.1.1 and AS/NZS 3000 Appendix C data. That is a deliberate,
 * documented state — but it must be impossible to miss.
 *
 * This module is the single place that decides whether the bundled data is fit
 * to design from, and produces the banner the UI is required to show. Flipping
 * the datasets to `verified` (after the transcription described in
 * docs/DATA_VERIFICATION.md) turns the banner off automatically — there is no
 * separate switch to remember.
 */

import type { DatasetStatus, Dataset } from './types';
import { CCC_TABLE } from './data/installation';
import { AMBIENT_FACTORS, BURIAL_FACTORS, GROUPING_FACTORS } from './data/derating';
import { MAX_DEMAND_RULES, PER_DWELLING_TABLE } from './data/maxDemand';
import { EARTH_CONDUCTOR_TABLE } from './data/protection';
import { CABLE_DIAMETER_TABLE, CONDUIT_TABLE } from './data/conduit';
import { REACTANCE_50HZ, RESISTANCE_20C } from './data/conductors';
import { worstStatus } from './result';

/** Every dataset the app bundles, for the data-provenance screen. */
export const ALL_DATASETS: Dataset<unknown>[] = [
  RESISTANCE_20C,
  REACTANCE_50HZ,
  CCC_TABLE,
  AMBIENT_FACTORS,
  GROUPING_FACTORS,
  BURIAL_FACTORS,
  MAX_DEMAND_RULES,
  PER_DWELLING_TABLE,
  EARTH_CONDUCTOR_TABLE,
  CONDUIT_TABLE,
  CABLE_DIAMETER_TABLE,
];

/** True when every bundled dataset has been verified against its Standard. */
export function allDataVerified(): boolean {
  return ALL_DATASETS.every((d) => d.status === 'verified');
}

export function datasetsNeedingVerification(): Dataset<unknown>[] {
  return ALL_DATASETS.filter((d) => d.status !== 'verified');
}

/** The worst status across every bundled dataset. */
export function overallDataStatus(): DatasetStatus {
  return worstStatus(...ALL_DATASETS.map((d) => d.status));
}

export interface DataQualityBanner {
  severity: 'none' | 'caution' | 'blocking';
  title: string;
  message: string;
}

const STATUS_TEXT: Record<DatasetStatus, string> = {
  verified: 'checked against the cited Standard',
  derived: 'derived from verified data',
  illustrative: 'typical values, not from the Standard',
  unverified: 'placeholder values, NOT from the Standard',
};

export function describeStatus(status: DatasetStatus): string {
  return STATUS_TEXT[status];
}

/**
 * The banner for a result that touched data of the given status.
 * `blocking` means the UI must show it prominently and must not let the result
 * be presented as a design outcome.
 */
export function bannerFor(status: DatasetStatus): DataQualityBanner {
  switch (status) {
    case 'verified':
      return {
        severity: 'none',
        title: '',
        message: '',
      };
    case 'derived':
      return {
        severity: 'caution',
        title: 'Derived values',
        message:
          'Some figures in this result are derived from verified data rather ' +
          'than read directly from a table. Cross-check against the Standard.',
      };
    case 'illustrative':
      return {
        severity: 'caution',
        title: 'Typical values used',
        message:
          'This result uses typical manufacturer or industry values rather than ' +
          'figures from the Standard. Confirm against the actual product data.',
      };
    case 'unverified':
      return {
        severity: 'blocking',
        title: 'Unverified reference data — not for design',
        message:
          'This result was produced using PLACEHOLDER tables, not the figures ' +
          'from AS/NZS 3008.1.1 or AS/NZS 3000. The arithmetic is correct but ' +
          'the underlying numbers are not the Standard\'s. Do not use this ' +
          'result for design or compliance until the reference data has been ' +
          'replaced and verified. See Settings → Data provenance.',
      };
  }
}

/** Banner for the whole app, shown on the home screen while data is unverified. */
export function appDataBanner(): DataQualityBanner {
  return bannerFor(overallDataStatus());
}
