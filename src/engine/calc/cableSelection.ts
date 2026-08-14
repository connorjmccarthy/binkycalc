/**
 * Cable selection (brief §3).
 *
 * The requirement is explicit: the app must show WHY a size was chosen, not
 * just print "6 mm²". So the algorithm walks every candidate size from the
 * smallest upwards, records a PASS/FAIL verdict against each constraint for
 * each size, and returns the whole ladder — not just the winner.
 *
 * Constraints applied, in order:
 *   1. Protective device coordination: Ib ≤ In ≤ Iz
 *   2. Current-carrying capacity after derating: Iz ≥ In
 *   3. Voltage drop within the selected limit
 *   4. Minimum size rules for the circuit type
 */

import type {
  CalcResult,
  ConductorMaterial,
  InsulationType,
  InstallationMethodId,
  LengthBasis,
  LoadedConductors,
  PhaseConfig,
} from '../types';
import { builder } from '../result';
import { AS_NZS_3000_2018, AS_NZS_3008_1_1_2017, ref } from '../standards';
import { baseCcc, CCC_TABLE, getInstallationMethod } from '../data/installation';
import { sizesFor } from '../data/conductors';
import {
  minimumEarthSize,
  nextDeviceRating,
  EARTH_CONDUCTOR_TABLE,
} from '../data/protection';
import { type GroupingArrangement } from '../data/derating';
import { calculateDerating } from './derating';
import { calculateVoltageDrop } from './voltageDrop';
import { amps, factor, isPositive, metres, mm2, percent, round } from '../units';

export interface CableSelectionInput {
  /** Design current Ib, amperes. */
  designCurrent: number;
  voltage: number;
  phase: PhaseConfig;
  material: ConductorMaterial;
  insulation: InsulationType;
  loadedConductors: LoadedConductors;
  method: InstallationMethodId;
  ambientC: number;
  circuitsInGroup: number;
  groupingArrangement?: GroupingArrangement;
  burialDepthM?: number;
  soilResistivity?: number;
  length: number;
  lengthBasis: LengthBasis;
  powerFactor?: number;
  voltDropLimitPercent?: number;
  /**
   * Protective device rating In. When omitted, the next standard rating at or
   * above the design current is used.
   */
  deviceRating?: number;
  /** Smallest size the installation rules allow for this circuit, mm². */
  minimumSizeMm2?: number;
}

export type Verdict = 'PASS' | 'FAIL' | 'N/A';

export interface SizeCandidate {
  size: number;
  /** Tabulated capacity before derating, A. */
  baseCapacity: number;
  /** Capacity after the combined rating factor, A. */
  deratedCapacity: number;
  capacityVerdict: Verdict;
  voltageDropPercent: number;
  voltageDropVolts: number;
  voltDropVerdict: Verdict;
  minimumSizeVerdict: Verdict;
  /** PASS only when every applicable constraint passes. */
  overall: Verdict;
  /** Why this size failed, if it did. */
  failureReasons: string[];
}

export interface CableSelectionOutput {
  designCurrent: number;
  deviceRating: number;
  deratingFactor: number;
  /** Capacity the cable must have after derating, A. */
  requiredCapacity: number;
  candidates: SizeCandidate[];
  /** The smallest size passing every constraint, or undefined if none does. */
  recommendedSize?: number;
  /** The constraint that determined the recommendation. */
  governingConstraint?: 'capacity' | 'voltage-drop' | 'minimum-size';
  /** Minimum earthing conductor for the recommended size, mm². */
  earthSize?: number;
  oneWayLength: number;
}

export function selectCable(
  input: CableSelectionInput,
): CalcResult<CableSelectionOutput> {
  const b = builder<CableSelectionOutput>();
  const refCcc = ref(AS_NZS_3008_1_1_2017, 'Section 3', 'Current-carrying capacity');
  const refCoord = ref(
    AS_NZS_3000_2018,
    'Clause 2.5.3',
    'Coordination between conductors and protective devices',
  );
  const refVd = ref(AS_NZS_3000_2018, 'Clause 3.6.2', 'Voltage drop');
  const refEarth = ref(AS_NZS_3000_2018, 'Table 5.1', 'Earthing conductor size');
  b.cite(refCcc, refCoord, refVd, refEarth);
  b.touched(CCC_TABLE.status).touched(EARTH_CONDUCTOR_TABLE.status);

  // -- validation ----------------------------------------------------------
  if (!isPositive(input.designCurrent)) b.error('Design current must be greater than zero.');
  if (!isPositive(input.voltage)) b.error('Supply voltage must be greater than zero.');
  if (!isPositive(input.length)) b.error('Cable length must be greater than zero.');
  if (!Number.isFinite(input.ambientC)) b.error('Ambient temperature is required.');
  if (!isPositive(input.circuitsInGroup)) {
    b.error('Number of circuits in the group must be at least 1.');
  }
  if (b.hasErrors) return b.fail();

  const method = getInstallationMethod(input.method);
  const vdLimit = input.voltDropLimitPercent ?? 5;

  b.step('Design current (Ib)', amps(input.designCurrent), 'Load current the circuit must carry');

  // -- protective device ---------------------------------------------------
  const autoRating = nextDeviceRating(input.designCurrent);
  if (input.deviceRating === undefined && autoRating === undefined) {
    return b.fail(
      `No standard protective device rating covers ${amps(input.designCurrent)}.`,
    );
  }
  const deviceRating = input.deviceRating ?? autoRating!;

  if (input.deviceRating === undefined) {
    b.assume(
      `Protective device rating taken as the next standard size above the design ` +
        `current: ${amps(deviceRating, 0)}.`,
    );
  }

  b.step(
    'Protective device rating (In)',
    amps(deviceRating, 0),
    `In ≥ Ib: ${amps(deviceRating, 0)} ≥ ${amps(input.designCurrent)}`,
  );

  if (deviceRating < input.designCurrent) {
    b.warn(
      'fail',
      'DEVICE_UNDERSIZED',
      'Protective device is smaller than the design current',
      `The device rating of ${amps(deviceRating, 0)} is below the design current ` +
        `of ${amps(input.designCurrent)}. The device will trip in normal service.`,
      refCoord,
    );
  }

  // -- derating ------------------------------------------------------------
  const derate = calculateDerating({
    insulation: input.insulation,
    method: input.method,
    ambientC: input.ambientC,
    circuitsInGroup: input.circuitsInGroup,
    groupingArrangement: input.groupingArrangement,
    burialDepthM: input.burialDepthM,
    soilResistivity: input.soilResistivity,
  });

  if (!derate.ok || !derate.value) {
    return b.fail(...derate.errors);
  }

  // Fold the derating narrative into this result so the user sees one story.
  for (const s of derate.steps) b.step(s.label, s.value, s.expression, s.note);
  for (const w of derate.warnings) b.warn(w.severity, w.code, w.title, w.detail, w.ref);
  for (const a of derate.assumptions) b.assume(a);
  b.cite(...derate.references);
  b.touched(derate.dataStatus);

  const k = derate.value.totalFactor;

  // The cable must carry the DEVICE rating, not merely the design current —
  // the device is what limits the current the cable can actually be subjected
  // to in service.
  const requiredCapacity = deviceRating / k;

  b.step(
    'Required tabulated capacity',
    amps(requiredCapacity),
    `In ÷ k = ${amps(deviceRating, 0)} ÷ ${factor(k)}`,
    'The cable must carry the protective device rating, not just the design ' +
      'current, because the device is what limits the current the cable can see.',
  );

  // -- one-way length for voltage drop ------------------------------------
  const oneWay = input.lengthBasis === 'one-way' ? input.length : input.length / 2;
  b.step(
    'Route length',
    `${metres(oneWay)} one-way`,
    input.lengthBasis === 'one-way'
      ? `${metres(input.length)} entered as one-way`
      : `${metres(input.length)} entered as total circuit length ÷ 2`,
  );

  // -- walk the candidates -------------------------------------------------
  const minSize = input.minimumSizeMm2 ?? 0;
  const candidates: SizeCandidate[] = [];

  for (const size of sizesFor(input.material)) {
    const base = baseCcc({
      material: input.material,
      insulation: input.insulation,
      size,
      method: input.method,
      loadedConductors: input.loadedConductors,
    });
    if (base === undefined) continue;

    const derated = base * k;
    const capacityVerdict: Verdict = derated >= deviceRating ? 'PASS' : 'FAIL';

    const vd = calculateVoltageDrop({
      current: input.designCurrent,
      voltage: input.voltage,
      phase: input.phase,
      material: input.material,
      size,
      length: oneWay,
      lengthBasis: 'one-way',
      powerFactor: input.powerFactor,
      insulation: input.insulation,
      limitPercent: vdLimit,
    });

    // A voltage-drop failure here means bad input, not a bad size; bail loudly
    // rather than silently skipping candidates.
    if (!vd.ok || !vd.value) return b.fail(...vd.errors);

    const voltDropVerdict: Verdict = vd.value.pass ? 'PASS' : 'FAIL';
    const minimumSizeVerdict: Verdict =
      minSize > 0 ? (size >= minSize ? 'PASS' : 'FAIL') : 'N/A';

    const failureReasons: string[] = [];
    if (capacityVerdict === 'FAIL') {
      failureReasons.push(
        `derated capacity ${amps(derated)} < device rating ${amps(deviceRating, 0)}`,
      );
    }
    if (voltDropVerdict === 'FAIL') {
      failureReasons.push(
        `voltage drop ${percent(vd.value.voltageDropPercent)} > ${percent(vdLimit)} limit`,
      );
    }
    if (minimumSizeVerdict === 'FAIL') {
      failureReasons.push(`below the ${mm2(minSize)} minimum for this circuit`);
    }

    const overall: Verdict = failureReasons.length === 0 ? 'PASS' : 'FAIL';

    candidates.push({
      size,
      baseCapacity: round(base, 1),
      deratedCapacity: round(derated, 1),
      capacityVerdict,
      voltageDropPercent: round(vd.value.voltageDropPercent, 2),
      voltageDropVolts: round(vd.value.voltageDrop, 2),
      voltDropVerdict,
      minimumSizeVerdict,
      overall,
      failureReasons,
    });
  }

  if (candidates.length === 0) {
    return b.fail(
      `No ${input.material} cable data is available for the selected installation method.`,
    );
  }

  // -- the ladder, shown in full ------------------------------------------
  for (const c of candidates) {
    b.step(
      mm2(c.size),
      c.overall,
      `capacity ${amps(c.deratedCapacity)} (${c.capacityVerdict}), ` +
        `Vd ${percent(c.voltageDropPercent)} (${c.voltDropVerdict})`,
      c.failureReasons.length > 0 ? c.failureReasons.join('; ') : undefined,
    );
  }

  const winner = candidates.find((c) => c.overall === 'PASS');

  if (!winner) {
    const largest = candidates[candidates.length - 1];
    b.warn(
      'fail',
      'NO_SUITABLE_SIZE',
      'No available cable size satisfies every constraint',
      `Even ${mm2(largest.size)} fails: ${largest.failureReasons.join('; ')}. ` +
        `Consider conductors in parallel, a shorter route, a different ` +
        `installation method, or a larger conductor material.`,
    );
    return b.build({
      designCurrent: input.designCurrent,
      deviceRating,
      deratingFactor: k,
      requiredCapacity: round(requiredCapacity, 1),
      candidates,
      oneWayLength: oneWay,
    });
  }

  // -- what governed the choice -------------------------------------------
  // The governing constraint is the one that ruled out the size immediately
  // below the winner. When nothing was ruled out, capacity governs by default.
  const belowWinner = candidates[candidates.indexOf(winner) - 1];
  let governing: CableSelectionOutput['governingConstraint'] = 'capacity';
  if (belowWinner) {
    if (belowWinner.minimumSizeVerdict === 'FAIL') governing = 'minimum-size';
    else if (belowWinner.capacityVerdict === 'FAIL') governing = 'capacity';
    else if (belowWinner.voltDropVerdict === 'FAIL') governing = 'voltage-drop';
  }

  const governingText: Record<NonNullable<CableSelectionOutput['governingConstraint']>, string> = {
    capacity: 'current-carrying capacity after derating',
    'voltage-drop': 'voltage drop',
    'minimum-size': 'the minimum size rule for this circuit type',
  };

  b.step(
    'Recommended size',
    mm2(winner.size),
    `Smallest size passing every constraint`,
    `Governed by ${governingText[governing]}.`,
  );

  // -- earthing ------------------------------------------------------------
  const earthSize = minimumEarthSize(winner.size);
  if (earthSize !== undefined) {
    b.step(
      'Minimum earthing conductor',
      mm2(earthSize),
      `For a ${mm2(winner.size)} active conductor`,
      'Minimum size only. An earth fault loop impedance check may require a ' +
        'larger earthing conductor.',
    );
  } else {
    b.warn(
      'warning',
      'EARTH_SIZE_UNKNOWN',
      'Earthing conductor size not tabulated',
      `No earthing conductor size is tabulated for a ${mm2(winner.size)} active ` +
        `conductor. Size it by calculation.`,
      refEarth,
    );
  }

  // -- coordination sanity check -------------------------------------------
  if (winner.deratedCapacity < deviceRating) {
    b.warn(
      'fail',
      'COORDINATION_FAIL',
      'Cable capacity below protective device rating',
      `Iz (${amps(winner.deratedCapacity)}) is below In (${amps(deviceRating, 0)}). ` +
        `The device would not protect the cable against overload.`,
      refCoord,
    );
  }

  const headroom = winner.deratedCapacity / deviceRating;
  if (headroom > 2.5) {
    b.warn(
      'info',
      'OVERSIZED_FOR_CAPACITY',
      'Cable is much larger than capacity alone requires',
      `${mm2(winner.size)} carries ${amps(winner.deratedCapacity)} against a ` +
        `${amps(deviceRating, 0)} device. Voltage drop over ${metres(oneWay)} is ` +
        `driving this selection, not capacity.`,
    );
  }

  return b.build({
    designCurrent: input.designCurrent,
    deviceRating,
    deratingFactor: k,
    requiredCapacity: round(requiredCapacity, 1),
    candidates,
    recommendedSize: winner.size,
    governingConstraint: governing,
    earthSize,
    oneWayLength: oneWay,
  });
}
