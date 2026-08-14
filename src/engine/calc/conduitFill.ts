/**
 * Conduit fill / space factor (brief §6).
 *
 * Answers two questions:
 *   - will this bundle of cables fit in this conduit?
 *   - if not, what is the smallest conduit that will?
 */

import type { CalcResult } from '../types';
import { builder } from '../result';
import { AS_NZS_3000_2018, ref } from '../standards';
import {
  CABLE_DIAMETER_TABLE,
  CABLE_FORM_LABELS,
  CONDUIT_TABLE,
  SPACE_FACTOR_LIMITS,
  type CableForm,
  type ConduitRunType,
  cableDiameter,
  conduitSizes,
} from '../data/conduit';
import { isPositive, mm2, percent, round } from '../units';

export interface ConduitCableEntry {
  size: number;
  form: CableForm;
  quantity: number;
}

export interface ConduitFillInput {
  /** Nominal conduit size, mm. Omit to size the conduit instead of checking one. */
  conduitNominal?: number;
  cables: ConduitCableEntry[];
  runType: ConduitRunType;
}

export interface ConduitCableLine {
  description: string;
  quantity: number;
  diameter: number;
  /** Cross-sectional area of one cable, mm². */
  unitArea: number;
  /** Total area for the quantity, mm². */
  totalArea: number;
}

export interface ConduitFillOutput {
  lines: ConduitCableLine[];
  /** Total cable cross-sectional area, mm². */
  totalCableArea: number;
  /** Internal area of the checked conduit, mm². Undefined in sizing mode. */
  conduitArea?: number;
  /** Actual space factor as a fraction. Undefined in sizing mode. */
  spaceFactor?: number;
  /** Permitted space factor for the run type, as a fraction. */
  spaceFactorLimit: number;
  pass?: boolean;
  /** Smallest conduit that satisfies the limit. */
  recommendedConduit?: number;
  /** Total cable count. */
  cableCount: number;
}

export function calculateConduitFill(
  input: ConduitFillInput,
): CalcResult<ConduitFillOutput> {
  const b = builder<ConduitFillOutput>();
  const refSpace = ref(AS_NZS_3000_2018, 'Clause 3.10.2', 'Space factor of wiring enclosures');
  b.cite(refSpace);
  b.touched(CONDUIT_TABLE.status).touched(CABLE_DIAMETER_TABLE.status);

  if (input.cables.length === 0) {
    return b.fail('Add at least one cable.');
  }

  const lines: ConduitCableLine[] = [];
  let totalArea = 0;
  let cableCount = 0;

  for (const c of input.cables) {
    if (!isPositive(c.quantity) || !Number.isInteger(c.quantity)) {
      b.error(`Quantity for ${mm2(c.size)} must be a whole number of 1 or more.`);
      continue;
    }
    const od = cableDiameter(c.size, c.form);
    if (od === undefined) {
      b.error(
        `No diameter data for ${mm2(c.size)} as "${CABLE_FORM_LABELS[c.form]}". ` +
          `That combination may not be manufactured — check the cable data sheet.`,
      );
      continue;
    }
    const unitArea = Math.PI * Math.pow(od / 2, 2);
    const lineArea = unitArea * c.quantity;
    lines.push({
      description: `${c.quantity} × ${mm2(c.size)} ${CABLE_FORM_LABELS[c.form]}`,
      quantity: c.quantity,
      diameter: od,
      unitArea: round(unitArea, 2),
      totalArea: round(lineArea, 2),
    });
    totalArea += lineArea;
    cableCount += c.quantity;

    b.step(
      `${c.quantity} × ${mm2(c.size)} ${CABLE_FORM_LABELS[c.form]}`,
      `${round(lineArea, 1)} mm²`,
      `${c.quantity} × π × (${od} mm ÷ 2)²`,
    );
  }

  if (b.hasErrors) return b.fail();

  const limitDef = SPACE_FACTOR_LIMITS[input.runType];
  const limit = limitDef.limit;

  b.step('Total cable area', `${round(totalArea, 1)} mm²`, 'Sum of all cable areas');
  b.step(
    'Permitted space factor',
    percent(limit * 100),
    limitDef.label,
    'Design guidance for drawing cables in and out without damage, not a ' +
      'verbatim figure from the Standard. Confirm against Clause 3.10.2 and the ' +
      'conduit manufacturer\'s data.',
  );

  // Note: flat cables do not pack as circles. Treating a flat TPS cable as a
  // circle of its major diameter is conservative, which is the right direction
  // for a design aid.
  if (input.cables.some((c) => c.form === 'flat2c' || c.form === 'flat3c')) {
    b.assume(
      'Flat cables are treated as circles of their major diameter. This is ' +
        'conservative: flat cables pack more tightly than the calculation assumes.',
    );
  }

  const sizes = conduitSizes();
  const recommended = sizes.find((s) => {
    const area = Math.PI * Math.pow(s.internalDiameter / 2, 2);
    return totalArea / area <= limit;
  });

  // -- sizing mode ---------------------------------------------------------
  if (input.conduitNominal === undefined) {
    if (!recommended) {
      b.warn(
        'fail',
        'NO_CONDUIT_FITS',
        'No tabulated conduit size is large enough',
        `${round(totalArea, 1)} mm² of cable at a ${percent(limit * 100)} space ` +
          `factor needs more than the largest tabulated conduit. Split the cables ` +
          `across multiple enclosures, or use cable tray or ladder.`,
        refSpace,
      );
      return b.build({
        lines,
        totalCableArea: round(totalArea, 1),
        spaceFactorLimit: limit,
        cableCount,
      });
    }
    const area = Math.PI * Math.pow(recommended.internalDiameter / 2, 2);
    b.step(
      'Smallest suitable conduit',
      recommended.label,
      `Internal area ${round(area, 1)} mm², space factor ` +
        `${percent((totalArea / area) * 100)}`,
    );
    return b.build({
      lines,
      totalCableArea: round(totalArea, 1),
      spaceFactorLimit: limit,
      recommendedConduit: recommended.nominal,
      cableCount,
    });
  }

  // -- check mode ----------------------------------------------------------
  const conduit = sizes.find((s) => s.nominal === input.conduitNominal);
  if (!conduit) {
    return b.fail(`${input.conduitNominal} mm is not a tabulated conduit size.`);
  }

  const conduitArea = Math.PI * Math.pow(conduit.internalDiameter / 2, 2);
  const spaceFactor = totalArea / conduitArea;
  const pass = spaceFactor <= limit;

  b.step(
    'Conduit internal area',
    `${round(conduitArea, 1)} mm²`,
    `π × (${conduit.internalDiameter} mm ÷ 2)² for ${conduit.label} conduit`,
  );
  b.step(
    'Space factor',
    percent(spaceFactor * 100),
    `${round(totalArea, 1)} mm² ÷ ${round(conduitArea, 1)} mm²`,
  );
  b.step(
    'Result',
    pass ? 'PASS' : 'FAIL',
    `${percent(spaceFactor * 100)} against a ${percent(limit * 100)} limit`,
  );

  if (!pass) {
    b.warn(
      'fail',
      'CONDUIT_OVERFILLED',
      'Conduit is overfilled',
      `Space factor is ${percent(spaceFactor * 100)} against a limit of ` +
        `${percent(limit * 100)}.` +
        (recommended
          ? ` The smallest suitable conduit is ${recommended.label}.`
          : ` No tabulated conduit size is large enough — split the cables.`),
      refSpace,
    );
  }

  if (cableCount > 1) {
    b.warn(
      'info',
      'GROUPING_REMINDER',
      'Remember to derate for grouping',
      `${cableCount} cables in one enclosure means the circuits are bunched. ` +
        `Apply the grouping rating factor to each circuit's current-carrying ` +
        `capacity — fitting in the conduit is not the same as being adequately rated.`,
    );
  }

  return b.build({
    lines,
    totalCableArea: round(totalArea, 1),
    conduitArea: round(conduitArea, 1),
    spaceFactor: round(spaceFactor, 4),
    spaceFactorLimit: limit,
    pass,
    recommendedConduit: recommended?.nominal,
    cableCount,
  });
}
