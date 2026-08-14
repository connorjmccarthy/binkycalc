/**
 * Fundamental electrical calculations (brief §6).
 *
 * Ohm's law, power, single- and three-phase current, kW↔A, kVA and power
 * factor. These are physics rather than Standards, so they carry no dataset
 * provenance concerns — but they still return the full working.
 */

import type { CalcResult, PhaseConfig } from '../types';
import { builder } from '../result';
import { NOMINAL_VOLTAGES } from '../data/protection';
import {
  SQRT3,
  amps,
  isPositive,
  ohms,
  percent,
  round,
  volts,
  watts,
} from '../units';

// ---------------------------------------------------------------------------
// Ohm's law
// ---------------------------------------------------------------------------

export interface OhmsLawInput {
  voltage?: number;
  current?: number;
  resistance?: number;
  power?: number;
}

export interface OhmsLawOutput {
  voltage: number;
  current: number;
  resistance: number;
  power: number;
}

/**
 * Solves for all four quantities given any two. Rejects zero-valued inputs that
 * would make the system unsolvable rather than returning Infinity.
 */
export function solveOhmsLaw(input: OhmsLawInput): CalcResult<OhmsLawOutput> {
  const b = builder<OhmsLawOutput>();
  const given = (['voltage', 'current', 'resistance', 'power'] as const).filter(
    (k) => input[k] !== undefined,
  );

  if (given.length < 2) {
    return b.fail('Enter any two of voltage, current, resistance and power.');
  }
  for (const k of given) {
    if (!isPositive(input[k])) {
      b.error(`${k[0].toUpperCase()}${k.slice(1)} must be greater than zero.`);
    }
  }
  if (b.hasErrors) return b.fail();

  const { voltage: V, current: I, resistance: R, power: P } = input;
  let v: number, i: number, r: number, p: number;
  let formula: string;

  if (V !== undefined && I !== undefined) {
    v = V; i = I; r = V / I; p = V * I;
    formula = 'R = V / I,  P = V × I';
  } else if (V !== undefined && R !== undefined) {
    v = V; r = R; i = V / R; p = (V * V) / R;
    formula = 'I = V / R,  P = V² / R';
  } else if (V !== undefined && P !== undefined) {
    v = V; p = P; i = P / V; r = (V * V) / P;
    formula = 'I = P / V,  R = V² / P';
  } else if (I !== undefined && R !== undefined) {
    i = I; r = R; v = I * R; p = I * I * R;
    formula = 'V = I × R,  P = I² × R';
  } else if (I !== undefined && P !== undefined) {
    i = I; p = P; v = P / I; r = P / (I * I);
    formula = 'V = P / I,  R = P / I²';
  } else {
    // R and P
    r = R!; p = P!; v = Math.sqrt(P! * R!); i = Math.sqrt(P! / R!);
    formula = 'V = √(P × R),  I = √(P / R)';
  }

  b.step('Given', given.join(', '));
  b.step('Formulae used', undefined, formula);
  b.step('Voltage', volts(v));
  b.step('Current', amps(i, 3));
  b.step('Resistance', ohms(r, 3));
  b.step('Power', watts(p, 2));

  // Unrounded, for the same reason as calculatePower below.
  return b.build({ voltage: v, current: i, resistance: r, power: p });
}

// ---------------------------------------------------------------------------
// Power / current conversions
// ---------------------------------------------------------------------------

export interface PowerInput {
  phase: PhaseConfig;
  voltage?: number;
  /** Real power, watts. Supply this OR current. */
  power?: number;
  /** Line current, amperes. Supply this OR power. */
  current?: number;
  powerFactor?: number;
  /** Motor efficiency 0–1, applied when converting shaft power to input power. */
  efficiency?: number;
}

export interface PowerOutput {
  voltage: number;
  current: number;
  /** Real power, watts. */
  realPower: number;
  /** Apparent power, volt-amperes. */
  apparentPower: number;
  /** Reactive power, volt-amperes reactive. */
  reactivePower: number;
  powerFactor: number;
  phase: PhaseConfig;
}

export function calculatePower(input: PowerInput): CalcResult<PowerOutput> {
  const b = builder<PowerOutput>();
  const voltage =
    input.voltage ??
    (input.phase === 'three' ? NOMINAL_VOLTAGES.threePhase : NOMINAL_VOLTAGES.singlePhase);
  const pf = input.powerFactor ?? 1;
  const eff = input.efficiency ?? 1;

  if (!isPositive(voltage)) b.error('Voltage must be greater than zero.');
  if (pf <= 0 || pf > 1) b.error('Power factor must be greater than 0 and at most 1.');
  if (eff <= 0 || eff > 1) b.error('Efficiency must be greater than 0 and at most 1.');
  if (input.power === undefined && input.current === undefined) {
    b.error('Enter either power or current.');
  }
  if (input.power !== undefined && input.current !== undefined) {
    b.error('Enter power or current, not both.');
  }
  if (b.hasErrors) return b.fail();

  if (input.voltage === undefined) b.assume(`Supply voltage taken as ${voltage} V.`);
  if (input.powerFactor === undefined) b.assume('Power factor assumed to be 1.0.');

  const k = input.phase === 'three' ? SQRT3 : 1;
  const kText = input.phase === 'three' ? '√3 × ' : '';

  let current: number;
  let realPower: number;

  if (input.current !== undefined) {
    if (!isPositive(input.current)) return b.fail('Current must be greater than zero.');
    current = input.current;
    realPower = k * voltage * current * pf;
    b.step(
      'Real power',
      watts(realPower, 1),
      `P = ${kText}V × I × pf = ${kText}${voltage} × ${amps(current)} × ${pf}`,
    );
  } else {
    if (!isPositive(input.power)) return b.fail('Power must be greater than zero.');
    // Efficiency converts shaft/output power to electrical input power.
    realPower = input.power / eff;
    if (eff !== 1) {
      b.step(
        'Electrical input power',
        watts(realPower, 1),
        `P_in = P_out / η = ${watts(input.power)} / ${eff}`,
      );
    }
    current = realPower / (k * voltage * pf);
    b.step(
      'Line current',
      amps(current, 2),
      `I = P / (${kText}V × pf) = ${watts(realPower, 1)} / (${kText}${voltage} × ${pf})`,
    );
  }

  const apparent = k * voltage * current;
  const reactive = Math.sqrt(Math.max(0, apparent * apparent - realPower * realPower));

  b.step('Apparent power', `${round(apparent / 1000, 3)} kVA`, `S = ${kText}V × I`);
  b.step('Reactive power', `${round(reactive / 1000, 3)} kVAr`, 'Q = √(S² − P²)');
  b.step('Power factor', round(pf, 3).toString(), 'pf = P / S');

  if (pf < 0.8) {
    b.warn(
      'info',
      'LOW_POWER_FACTOR',
      'Low power factor',
      `At pf ${round(pf, 2)} the circuit draws ${round(apparent / 1000, 2)} kVA to ` +
        `deliver ${round(realPower / 1000, 2)} kW. Cables and protection must be ` +
        `sized on the current, not the kilowatts.`,
    );
  }

  // Returned values are unrounded. The `steps` above already carry rounded
  // display strings; rounding here too would compound error when one result
  // feeds another (e.g. power → current → cable selection).
  return b.build({
    voltage,
    current,
    realPower,
    apparentPower: apparent,
    reactivePower: reactive,
    powerFactor: pf,
    phase: input.phase,
  });
}

// ---------------------------------------------------------------------------
// Power factor correction
// ---------------------------------------------------------------------------

export interface PowerFactorCorrectionInput {
  realPowerW: number;
  existingPf: number;
  targetPf: number;
  voltage: number;
  phase: PhaseConfig;
}

export interface PowerFactorCorrectionOutput {
  /** Correction capacitor rating required, VAr. */
  kvarRequired: number;
  currentBefore: number;
  currentAfter: number;
  currentReduction: number;
}

export function calculatePowerFactorCorrection(
  input: PowerFactorCorrectionInput,
): CalcResult<PowerFactorCorrectionOutput> {
  const b = builder<PowerFactorCorrectionOutput>();

  if (!isPositive(input.realPowerW)) b.error('Real power must be greater than zero.');
  if (input.existingPf <= 0 || input.existingPf > 1) {
    b.error('Existing power factor must be greater than 0 and at most 1.');
  }
  if (input.targetPf <= 0 || input.targetPf > 1) {
    b.error('Target power factor must be greater than 0 and at most 1.');
  }
  if (input.targetPf <= input.existingPf) {
    b.error('Target power factor must be higher than the existing power factor.');
  }
  if (!isPositive(input.voltage)) b.error('Voltage must be greater than zero.');
  if (b.hasErrors) return b.fail();

  const tan1 = Math.tan(Math.acos(input.existingPf));
  const tan2 = Math.tan(Math.acos(input.targetPf));
  const kvar = (input.realPowerW * (tan1 - tan2)) / 1000;

  const k = input.phase === 'three' ? SQRT3 : 1;
  const iBefore = input.realPowerW / (k * input.voltage * input.existingPf);
  const iAfter = input.realPowerW / (k * input.voltage * input.targetPf);

  b.step('tan φ₁', round(tan1, 4).toString(), `tan(arccos ${input.existingPf})`);
  b.step('tan φ₂', round(tan2, 4).toString(), `tan(arccos ${input.targetPf})`);
  b.step(
    'Correction required',
    `${round(kvar, 2)} kVAr`,
    `Q = P × (tan φ₁ − tan φ₂) = ${round(input.realPowerW / 1000, 2)} kW × ` +
      `(${round(tan1, 3)} − ${round(tan2, 3)})`,
  );
  b.step('Current before correction', amps(iBefore, 2));
  b.step('Current after correction', amps(iAfter, 2));
  b.step(
    'Current reduction',
    percent(((iBefore - iAfter) / iBefore) * 100),
    `${amps(iBefore - iAfter, 2)} less line current`,
  );

  b.warn(
    'info',
    'PFC_HARMONICS',
    'Check for harmonics before fitting capacitors',
    'Power factor correction capacitors can resonate with supply inductance on ' +
      'installations with significant harmonic content, e.g. variable speed ' +
      'drives and LED lighting. Detuned reactors may be required.',
  );

  return b.build({
    kvarRequired: kvar,
    currentBefore: iBefore,
    currentAfter: iAfter,
    currentReduction: iBefore - iAfter,
  });
}
