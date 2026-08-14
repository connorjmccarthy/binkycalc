/**
 * Circuit schedule checking (brief §8 and §9).
 *
 * "The app should flag potential issues rather than silently accepting them."
 *
 * Takes a row from a circuit schedule — the values an electrician has actually
 * chosen, not values the app selected — and audits them against the same
 * constraints the cable selector applies. This is the reverse direction to
 * selectCable: there the app picks a size, here it marks the user's homework.
 */

import type {
  CalcResult,
  ConductorMaterial,
  InsulationType,
  InstallationMethodId,
  LengthBasis,
  PhaseConfig,
} from '../types';
import { builder } from '../result';
import { AS_NZS_3000_2018, ref } from '../standards';
import { baseCcc, CCC_TABLE } from '../data/installation';
import { hasSize, sizesFor } from '../data/conductors';
import { minimumEarthSize } from '../data/protection';
import { calculateDerating } from './derating';
import { calculateVoltageDrop } from './voltageDrop';
import { amps, factor, mm2, percent, round } from '../units';

export interface CircuitCheckInput {
  name: string;
  loadAmps: number;
  phase: PhaseConfig;
  voltage: number;
  cableSizeMm2: number;
  material: ConductorMaterial;
  insulation: InsulationType;
  method: InstallationMethodId;
  lengthM: number;
  lengthBasis: LengthBasis;
  ambientC: number;
  circuitsInGroup: number;
  breakerAmps: number;
  rcdMa: number | null;
  earthSizeMm2?: number;
  voltDropLimitPercent?: number;
}

export interface CircuitCheckOutput {
  name: string;
  deratedCapacity: number;
  deratingFactor: number;
  voltageDropPercent: number;
  voltageDropVolts: number;
  capacityPass: boolean;
  voltDropPass: boolean;
  coordinationPass: boolean;
  earthPass: boolean;
  /** True only when every check passes. */
  overallPass: boolean;
  /** Smallest standard size that would fix a failing circuit. */
  suggestedSizeMm2?: number;
}

export function checkCircuit(input: CircuitCheckInput): CalcResult<CircuitCheckOutput> {
  const b = builder<CircuitCheckOutput>();
  const refCoord = ref(AS_NZS_3000_2018, 'Clause 2.5.3', 'Conductor / device coordination');
  const refVd = ref(AS_NZS_3000_2018, 'Clause 3.6.2', 'Voltage drop');
  const refEarth = ref(AS_NZS_3000_2018, 'Table 5.1', 'Earthing conductor size');
  const refRcd = ref(AS_NZS_3000_2018, 'Clause 2.6', 'RCD protection');
  b.cite(refCoord, refVd, refEarth);
  b.touched(CCC_TABLE.status);

  if (!hasSize(input.material, input.cableSizeMm2)) {
    return b.fail(
      `${mm2(input.cableSizeMm2)} is not a standard ${input.material} conductor size.`,
    );
  }
  if (input.loadAmps <= 0) return b.fail('Load current must be greater than zero.');
  if (input.breakerAmps <= 0) return b.fail('Breaker rating must be greater than zero.');
  if (input.lengthM <= 0) return b.fail('Cable length must be greater than zero.');

  const loadedConductors = input.phase === 'three' ? 3 : 2;

  // -- derating ------------------------------------------------------------
  const derate = calculateDerating({
    insulation: input.insulation,
    method: input.method,
    ambientC: input.ambientC,
    circuitsInGroup: input.circuitsInGroup,
  });
  if (!derate.ok || !derate.value) return b.fail(...derate.errors);
  b.touched(derate.dataStatus);
  b.cite(...derate.references);

  const k = derate.value.totalFactor;
  const base = baseCcc({
    material: input.material,
    insulation: input.insulation,
    size: input.cableSizeMm2,
    method: input.method,
    loadedConductors,
  });
  if (base === undefined) {
    return b.fail(
      `No current-carrying capacity data for ${mm2(input.cableSizeMm2)} ` +
        `${input.material} using this installation method.`,
    );
  }
  const derated = base * k;

  b.step('Tabulated capacity', amps(base), `${mm2(input.cableSizeMm2)} ${input.material}`);
  b.step('Combined rating factor', factor(k), `${input.ambientC} °C, ${input.circuitsInGroup} circuits`);
  b.step('Derated capacity (Iz)', amps(derated), `${amps(base)} × ${factor(k)}`);

  // -- voltage drop --------------------------------------------------------
  const vdLimit = input.voltDropLimitPercent ?? 5;
  const vd = calculateVoltageDrop({
    current: input.loadAmps,
    voltage: input.voltage,
    phase: input.phase,
    material: input.material,
    size: input.cableSizeMm2,
    length: input.lengthM,
    lengthBasis: input.lengthBasis,
    insulation: input.insulation,
    limitPercent: vdLimit,
  });
  if (!vd.ok || !vd.value) return b.fail(...vd.errors);

  b.step('Voltage drop', `${percent(vd.value.voltageDropPercent)}`, `${round(vd.value.voltageDrop, 2)} V`);

  // -- the checks ----------------------------------------------------------
  const capacityPass = derated >= input.breakerAmps;
  const voltDropPass = vd.value.pass;
  const coordinationPass = input.loadAmps <= input.breakerAmps;
  const requiredEarth = minimumEarthSize(input.cableSizeMm2);
  const earthPass =
    input.earthSizeMm2 === undefined ||
    requiredEarth === undefined ||
    input.earthSizeMm2 >= requiredEarth;

  if (!coordinationPass) {
    b.warn(
      'fail',
      'BREAKER_UNDERSIZED',
      `${input.name}: breaker smaller than the load`,
      `Load is ${amps(input.loadAmps)} but the breaker is ${amps(input.breakerAmps, 0)}. ` +
        `Ib ≤ In is not satisfied — the breaker will trip in normal service.`,
      refCoord,
    );
  }

  if (!capacityPass) {
    b.warn(
      'fail',
      'CABLE_CAPACITY',
      `${input.name}: cable capacity below breaker rating`,
      `Derated cable capacity is ${amps(derated)} but the breaker is ` +
        `${amps(input.breakerAmps, 0)}. In ≤ Iz is not satisfied — the breaker ` +
        `would not protect the cable against overload.`,
      refCoord,
    );
  }

  if (!voltDropPass) {
    b.warn(
      'fail',
      'VOLTAGE_DROP',
      `${input.name}: voltage drop exceeds the limit`,
      `Calculated ${percent(vd.value.voltageDropPercent)} against a ` +
        `${percent(vdLimit)} limit. Maximum run at this size is ` +
        `${round(vd.value.maxLengthForLimit, 1)} m one-way.`,
      refVd,
    );
  }

  if (!earthPass) {
    b.warn(
      'fail',
      'EARTH_UNDERSIZED',
      `${input.name}: earthing conductor undersized`,
      `${mm2(input.earthSizeMm2!)} earth with a ${mm2(input.cableSizeMm2)} active. ` +
        `Minimum is ${mm2(requiredEarth!)}.`,
      refEarth,
    );
  }

  if (input.rcdMa === null) {
    b.warn(
      'warning',
      'NO_RCD',
      `${input.name}: no RCD recorded`,
      'Most final subcircuits in domestic installations require RCD protection. ' +
        'Confirm whether this circuit is one of the permitted exceptions.',
      refRcd,
    );
  }

  // -- what would fix it ---------------------------------------------------
  let suggested: number | undefined;
  if (!capacityPass || !voltDropPass) {
    for (const size of sizesFor(input.material)) {
      if (size <= input.cableSizeMm2) continue;
      const cap = baseCcc({
        material: input.material,
        insulation: input.insulation,
        size,
        method: input.method,
        loadedConductors,
      });
      if (cap === undefined) continue;
      const trialVd = calculateVoltageDrop({
        current: input.loadAmps,
        voltage: input.voltage,
        phase: input.phase,
        material: input.material,
        size,
        length: input.lengthM,
        lengthBasis: input.lengthBasis,
        insulation: input.insulation,
        limitPercent: vdLimit,
      });
      if (cap * k >= input.breakerAmps && trialVd.value?.pass) {
        suggested = size;
        break;
      }
    }
    if (suggested !== undefined) {
      b.step('Next suitable cable size', mm2(suggested), 'Smallest size that clears every failing check');
    } else {
      b.warn(
        'warning',
        'NO_FIX_BY_SIZE',
        `${input.name}: no larger cable fixes this`,
        'Increasing the conductor size alone does not resolve the failures. ' +
          'Reconsider the route length, installation method or protective device.',
      );
    }
  }

  const overallPass = capacityPass && voltDropPass && coordinationPass && earthPass;
  b.step('Overall', overallPass ? 'PASS' : 'FAIL');

  return b.build({
    name: input.name,
    deratedCapacity: round(derated, 1),
    deratingFactor: k,
    voltageDropPercent: round(vd.value.voltageDropPercent, 2),
    voltageDropVolts: round(vd.value.voltageDrop, 2),
    capacityPass,
    voltDropPass,
    coordinationPass,
    earthPass,
    overallPass,
    suggestedSizeMm2: suggested,
  });
}

export interface ScheduleSummary {
  total: number;
  passing: number;
  failing: number;
  results: Array<CalcResult<CircuitCheckOutput>>;
}

/** Checks every row in a schedule and summarises. */
export function checkSchedule(circuits: CircuitCheckInput[]): ScheduleSummary {
  const results = circuits.map(checkCircuit);
  const passing = results.filter((r) => r.ok && r.value?.overallPass).length;
  return {
    total: circuits.length,
    passing,
    failing: circuits.length - passing,
    results,
  };
}
