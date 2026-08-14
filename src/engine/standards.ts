/**
 * Standards registry.
 *
 * Standards are declared here once, versioned, so that a future edition can be
 * added without touching calculation code. Nothing in the engine may cite a
 * standard that is not registered here.
 *
 * Brief §11: "Do not mix requirements from different standards without clearly
 * identifying the source."
 */

import type { StandardId, StandardRef } from './types';

export const AS_NZS_3000_2018: StandardId = {
  designation: 'AS/NZS 3000',
  edition: '2018',
  amendment: 'Amdt 2:2021',
};

export const AS_NZS_3008_1_1_2017: StandardId = {
  designation: 'AS/NZS 3008.1.1',
  edition: '2017',
};

export const AS_NZS_3017_2022: StandardId = {
  designation: 'AS/NZS 3017',
  edition: '2022',
};

export const AS_NZS_3012_2019: StandardId = {
  designation: 'AS/NZS 3012',
  edition: '2019',
};

export const AS_NZS_3760_2022: StandardId = {
  designation: 'AS/NZS 3760',
  edition: '2022',
};

export const AS_NZS_5033_2021: StandardId = {
  designation: 'AS/NZS 5033',
  edition: '2021',
};

export const AS_NZS_4777_1_2016: StandardId = {
  designation: 'AS/NZS 4777.1',
  edition: '2016',
};

export const AS_NZS_3010_2017: StandardId = {
  designation: 'AS/NZS 3010',
  edition: '2017',
};

export const AS_NZS_2293_1_2018: StandardId = {
  designation: 'AS/NZS 2293.1',
  edition: '2018',
};

export const IEC_60228: StandardId = {
  designation: 'IEC 60228',
  edition: '2004',
};

/** Every standard the app knows about, for the reference browser. */
export const REGISTERED_STANDARDS: StandardId[] = [
  AS_NZS_3000_2018,
  AS_NZS_3008_1_1_2017,
  AS_NZS_3010_2017,
  AS_NZS_3012_2019,
  AS_NZS_3017_2022,
  AS_NZS_3760_2022,
  AS_NZS_4777_1_2016,
  AS_NZS_5033_2021,
  AS_NZS_2293_1_2018,
  IEC_60228,
];

export function formatStandard(id: StandardId): string {
  return id.amendment
    ? `${id.designation}:${id.edition} (${id.amendment})`
    : `${id.designation}:${id.edition}`;
}

export function formatRef(ref: StandardRef): string {
  return `${formatStandard(ref.standard)} — ${ref.locator}`;
}

export function ref(standard: StandardId, locator: string, note?: string): StandardRef {
  return { standard, locator, note };
}

/** Deduplicate a list of references by standard + locator. */
export function dedupeRefs(refs: StandardRef[]): StandardRef[] {
  const seen = new Set<string>();
  const out: StandardRef[] = [];
  for (const r of refs) {
    const key = `${formatStandard(r.standard)}|${r.locator}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

/**
 * The disclaimer that must accompany every calculation result (brief §14).
 * The UI is responsible for displaying it; it lives here so that it is
 * impossible to render an engine result without having access to it.
 */
export const DESIGN_AID_DISCLAIMER =
  'This calculation is a design aid only. Verify the final installation against ' +
  'the current applicable Australian Standards, manufacturer requirements and ' +
  'regulatory requirements.';
