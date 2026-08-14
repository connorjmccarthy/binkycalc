/**
 * Cable derating (brief §12 — "Cable Derating" is its own home-screen entry).
 *
 * Produces the combined rating factor applied to a cable's tabulated
 * current-carrying capacity, showing each contributing factor separately so the
 * electrician can see which condition is costing them capacity.
 */

import type { CalcResult, InsulationType, InstallationMethodId } from '../types';
import { builder } from '../result';
import { AS_NZS_3008_1_1_2017, ref } from '../standards';
import {
  AMBIENT_FACTORS,
  BURIAL_FACTORS,
  GROUPING_FACTORS,
  type GroupingArrangement,
  ambientFactor,
  depthFactor,
  groupingFactor,
  soilResistivityFactor,
} from '../data/derating';
import { getInstallationMethod } from '../data/installation';
import { degC, factor, isPositive, round } from '../units';

export interface DeratingInput {
  insulation: InsulationType;
  method: InstallationMethodId;
  /** Ambient air temperature, or soil temperature for buried runs, °C. */
  ambientC: number;
  /** Total circuits in the group, including this one. 1 means not grouped. */
  circuitsInGroup: number;
  /** How the grouped circuits are arranged. Ignored when circuitsInGroup is 1. */
  groupingArrangement?: GroupingArrangement;
  /** Burial depth, metres. Underground methods only. */
  burialDepthM?: number;
  /** Soil thermal resistivity, K·m/W. Underground methods only. */
  soilResistivity?: number;
}

export interface DeratingComponent {
  id: string;
  label: string;
  factor: number;
  detail: string;
}

export interface DeratingOutput {
  components: DeratingComponent[];
  /** Product of all applicable factors. */
  totalFactor: number;
}

export function calculateDerating(input: DeratingInput): CalcResult<DeratingOutput> {
  const b = builder<DeratingOutput>();
  b.cite(ref(AS_NZS_3008_1_1_2017, 'Section 3', 'Rating factors'));
  b.touched(AMBIENT_FACTORS.status)
    .touched(GROUPING_FACTORS.status)
    .touched(BURIAL_FACTORS.status);

  if (!Number.isFinite(input.ambientC)) b.error('Ambient temperature is required.');
  if (!isPositive(input.circuitsInGroup)) {
    b.error('Number of circuits in the group must be at least 1.');
  }
  if (b.hasErrors) return b.fail();

  const method = getInstallationMethod(input.method);
  const components: DeratingComponent[] = [];

  // -- ambient temperature -------------------------------------------------
  const ambient = ambientFactor(input.insulation, input.ambientC, method.underground);
  const ambientLabel = method.underground
    ? 'Soil temperature'
    : 'Ambient air temperature';
  components.push({
    id: 'ambient',
    label: ambientLabel,
    factor: ambient.factor,
    detail:
      `${degC(input.ambientC)} against a base of ${degC(method.baseAmbientC)} ` +
      `for ${input.insulation} insulation`,
  });
  b.step(
    `${ambientLabel} factor`,
    factor(ambient.factor),
    `${degC(input.ambientC)}, ${input.insulation}, base ${degC(method.baseAmbientC)}`,
  );
  if (ambient.clamped) {
    b.warn(
      'warning',
      'AMBIENT_OUT_OF_RANGE',
      'Ambient temperature outside the tabulated range',
      `${degC(input.ambientC)} falls outside the rating factor table. The nearest ` +
        `tabulated value has been used. Confirm against the Standard.`,
    );
  }

  // -- grouping ------------------------------------------------------------
  const arrangement: GroupingArrangement =
    input.groupingArrangement ?? (method.underground ? 'buried' : 'enclosed');
  const grouping = groupingFactor(arrangement, input.circuitsInGroup);
  if (input.circuitsInGroup > 1) {
    components.push({
      id: 'grouping',
      label: 'Grouping',
      factor: grouping.factor,
      detail: `${input.circuitsInGroup} circuits, ${arrangement}`,
    });
    b.step(
      'Grouping factor',
      factor(grouping.factor),
      `${input.circuitsInGroup} circuits in the group, ${arrangement} arrangement`,
    );
    if (input.groupingArrangement === undefined) {
      b.assume(
        `Grouped circuits assumed to be ${arrangement}. Spaced or tray-mounted ` +
          `arrangements derate less severely.`,
      );
    }
    if (grouping.clamped) {
      b.warn(
        'warning',
        'GROUPING_OUT_OF_RANGE',
        'More circuits than the table covers',
        `${input.circuitsInGroup} circuits exceeds the tabulated range. The most ` +
          `severe tabulated factor has been used.`,
      );
    }
  } else {
    b.step('Grouping factor', factor(1), 'Single circuit — no grouping derating');
  }

  // -- underground ---------------------------------------------------------
  if (method.underground) {
    const depth = input.burialDepthM ?? 0.5;
    if (input.burialDepthM === undefined) {
      b.assume('Burial depth assumed to be the reference depth of 0.5 m.');
    }
    const df = depthFactor(depth);
    components.push({
      id: 'depth',
      label: 'Depth of burial',
      factor: df.factor,
      detail: `${depth} m`,
    });
    b.step('Depth of burial factor', factor(df.factor), `${depth} m below finished level`);

    const soil = input.soilResistivity ?? 1.2;
    if (input.soilResistivity === undefined) {
      b.assume(
        'Soil thermal resistivity assumed to be the reference value of ' +
          '1.2 K·m/W. Dry sand and rocky fill are considerably worse and will ' +
          'reduce the cable rating.',
      );
    }
    const sf = soilResistivityFactor(soil);
    components.push({
      id: 'soil',
      label: 'Soil thermal resistivity',
      factor: sf.factor,
      detail: `${soil} K·m/W`,
    });
    b.step('Soil thermal resistivity factor', factor(sf.factor), `${soil} K·m/W`);
  }

  const totalFactor = components.reduce((acc, c) => acc * c.factor, 1);

  b.step(
    'Combined rating factor',
    factor(totalFactor),
    components.map((c) => factor(c.factor)).join(' × ') || '1',
    'Rating factors multiply. Each one applies independently to the cable\'s ' +
      'tabulated capacity.',
  );

  if (totalFactor < 0.5) {
    b.warn(
      'warning',
      'SEVERE_DERATING',
      'Severe derating',
      `The combined rating factor of ${factor(totalFactor)} removes more than half ` +
        `the cable's capacity. Consider splitting the group, improving ventilation, ` +
        `re-routing away from thermal insulation, or spacing the cables.`,
    );
  }

  return b.build({ components, totalFactor: round(totalFactor, 4) });
}
