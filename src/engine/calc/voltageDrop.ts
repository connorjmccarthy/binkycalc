/**
 * Voltage drop (brief §4).
 *
 * Deliberately explicit about the one-way vs total-circuit length distinction,
 * because that is the single most common source of a factor-of-two error.
 *
 * Method
 * ------
 * Voltage drop is computed from the conductor's resistance and reactance at its
 * operating temperature, which makes the power-factor term visible rather than
 * hidden inside a tabulated mV/A/m figure:
 *
 *   single phase:  Vd = 2  × I × (L/1000) × (R·cosφ + X·sinφ)
 *   three phase:   Vd = √3 × I × (L/1000) × (R·cosφ + X·sinφ)
 *
 * where L is the ONE-WAY route length in metres, R and X are per-conductor
 * ohms per kilometre, and φ is the load's phase angle.
 *
 * The `2` for single phase accounts for the active and neutral both carrying
 * the full load current. The `√3` for a balanced three-phase circuit is the
 * line-to-line equivalent; there is no neutral term because a balanced load has
 * no neutral current. This is why the two cases differ by √3/2 rather than by
 * a factor of two — a point worth understanding before trusting any result.
 */

import type {
  CalcResult,
  ConductorMaterial,
  InsulationType,
  LengthBasis,
  PhaseConfig,
} from '../types';
import { builder } from '../result';
import { AS_NZS_3008_1_1_2017, AS_NZS_3000_2018, ref } from '../standards';
import {
  hasSize,
  reactance,
  resistanceAt,
  REACTANCE_50HZ,
  RESISTANCE_20C,
} from '../data/conductors';
import { OPERATING_TEMP_C } from '../data/installation';
import { NOMINAL_VOLTAGES } from '../data/protection';
import {
  SQRT3,
  amps,
  factor,
  isPositive,
  metres,
  ohms,
  percent,
  round,
  sinFromPf,
  volts,
} from '../units';

export interface VoltageDropInput {
  current: number;
  /** Nominal supply voltage, volts. */
  voltage: number;
  phase: PhaseConfig;
  material: ConductorMaterial;
  size: number;
  /** Cable length as entered by the user. */
  length: number;
  /** How the user measured that length. THIS MATTERS — see module docs. */
  lengthBasis: LengthBasis;
  /** Load power factor, 0–1. Defaults to 1.0 (resistive). */
  powerFactor?: number;
  /** Insulation class, which sets the conductor operating temperature. */
  insulation?: InsulationType;
  /**
   * Conductor operating temperature override, °C. When omitted, the maximum
   * normal operating temperature for the insulation class is used, matching
   * the basis of the AS/NZS 3008.1.1 voltage drop tables.
   */
  operatingTempC?: number;
  /** Voltage drop limit to test against, percent. Defaults to 5%. */
  limitPercent?: number;
  /**
   * Number of conductors in parallel per phase. Halves the effective impedance
   * for two in parallel, and so on.
   */
  parallelConductors?: number;
}

export interface VoltageDropOutput {
  /** The one-way route length actually used in the calculation, metres. */
  oneWayLength: number;
  /** Conductor resistance at operating temperature, Ω/km per conductor. */
  resistancePerKm: number;
  /** Conductor reactance, Ω/km per conductor. */
  reactancePerKm: number;
  /** Effective impedance term R·cosφ + X·sinφ, Ω/km. */
  effectiveImpedancePerKm: number;
  /** Voltage drop, volts. */
  voltageDrop: number;
  /** Voltage drop as a percentage of nominal supply voltage. */
  voltageDropPercent: number;
  /** Voltage remaining at the load, volts. */
  voltageAtLoad: number;
  /** The limit tested against, percent. */
  limitPercent: number;
  pass: boolean;
  /** Maximum one-way run length that would still meet the limit, metres. */
  maxLengthForLimit: number;
  /** Equivalent AS/NZS 3008.1.1-style figure, mV per ampere per metre. */
  mvPerAmpPerMetre: number;
}

export function calculateVoltageDrop(
  input: VoltageDropInput,
): CalcResult<VoltageDropOutput> {
  const b = builder<VoltageDropOutput>();
  const refVd = ref(AS_NZS_3008_1_1_2017, 'Section 4', 'Voltage drop');
  const refLimit = ref(AS_NZS_3000_2018, 'Clause 3.6.2', 'Voltage drop limit');
  b.cite(refVd, refLimit);
  b.touched(RESISTANCE_20C.status).touched(REACTANCE_50HZ.status);

  // -- validation ----------------------------------------------------------
  if (!isPositive(input.current)) b.error('Load current must be greater than zero.');
  if (!isPositive(input.voltage)) b.error('Supply voltage must be greater than zero.');
  if (!isPositive(input.length)) b.error('Cable length must be greater than zero.');
  if (!hasSize(input.material, input.size)) {
    b.error(`${input.size} mm² is not a standard ${input.material} conductor size.`);
  }

  const pf = input.powerFactor ?? 1;
  if (pf <= 0 || pf > 1) b.error('Power factor must be greater than 0 and at most 1.');

  const parallel = input.parallelConductors ?? 1;
  if (!Number.isInteger(parallel) || parallel < 1) {
    b.error('Number of parallel conductors must be a whole number of 1 or more.');
  }

  if (b.hasErrors) return b.fail();

  // -- length basis --------------------------------------------------------
  // Resolved first and stated loudly: everything downstream scales with it.
  const oneWay =
    input.lengthBasis === 'one-way' ? input.length : input.length / 2;

  b.step(
    'Route length',
    metres(oneWay) + ' one-way',
    input.lengthBasis === 'one-way'
      ? `${metres(input.length)} entered as one-way length — used directly`
      : `${metres(input.length)} entered as total circuit length ÷ 2`,
    input.lengthBasis === 'total-circuit'
      ? 'Total circuit length is the there-and-back conductor length. The formula ' +
        'below already accounts for the return conductor, so the entered value is halved.'
      : 'One-way length is the distance from the switchboard to the load along the ' +
        'cable route. The formula below adds the return conductor.',
  );

  // -- conductor impedance -------------------------------------------------
  const insulation: InsulationType = input.insulation ?? 'V-75';
  const opTemp = input.operatingTempC ?? OPERATING_TEMP_C[insulation];
  if (input.operatingTempC === undefined) {
    b.assume(
      `Conductor at its maximum normal operating temperature of ${opTemp} °C ` +
        `(${insulation}), matching the basis of the Standard's voltage drop tables.`,
    );
  }

  const rPerKm = resistanceAt(input.material, input.size, opTemp) / parallel;
  const xPerKm = reactance(input.size) / parallel;

  b.step(
    'Conductor resistance at operating temperature',
    `${round(rPerKm, 4)} Ω/km`,
    `R₇₅ = R₂₀ × [1 + α(t − 20)] = ${round(
      resistanceAt(input.material, input.size, opTemp),
      4,
    )} Ω/km${parallel > 1 ? ` ÷ ${parallel} parallel` : ''}`,
  );

  if (parallel > 1) {
    b.step(
      'Parallel conductors',
      `${parallel} per phase`,
      'Impedance divided by the number of conductors in parallel',
      'Parallel conductors must be the same size, material, length and ' +
        'installation method, and must be terminated so that current shares evenly.',
    );
  }

  const cos = pf;
  const sin = sinFromPf(pf);
  const zEff = rPerKm * cos + xPerKm * sin;

  b.step(
    'Effective impedance',
    ohms(zEff) + '/km',
    `R·cosφ + X·sinφ = ${round(rPerKm, 4)} × ${round(cos, 3)} + ${round(
      xPerKm,
      4,
    )} × ${round(sin, 3)}`,
    pf === 1
      ? 'Unity power factor — the reactive term contributes nothing.'
      : `Power factor ${round(pf, 2)}, so sinφ = ${round(sin, 3)}.`,
  );

  // -- the drop ------------------------------------------------------------
  const phaseFactor = input.phase === 'three' ? SQRT3 : 2;
  const phaseFactorText = input.phase === 'three' ? '√3' : '2';

  const vd = phaseFactor * input.current * (oneWay / 1000) * zEff;
  const vdPercent = (vd / input.voltage) * 100;
  const vAtLoad = input.voltage - vd;

  b.step(
    'Voltage drop',
    volts(vd),
    `Vd = ${phaseFactorText} × I × (L/1000) × Z = ${phaseFactorText} × ${amps(
      input.current,
    )} × ${round(oneWay / 1000, 4)} km × ${ohms(zEff)}/km`,
    input.phase === 'three'
      ? 'Three phase, balanced load: √3 relates the per-phase drop to the ' +
        'line-to-line voltage. No neutral term — a balanced load carries no neutral current.'
      : 'Single phase: the factor of 2 accounts for the active and neutral ' +
        'conductors both carrying the full load current.',
  );

  b.step(
    'Voltage drop percentage',
    percent(vdPercent),
    `(${volts(vd)} ÷ ${volts(input.voltage, 0)}) × 100`,
  );

  b.step('Voltage at load', volts(vAtLoad), `${volts(input.voltage, 0)} − ${volts(vd)}`);

  // -- pass/fail -----------------------------------------------------------
  const limit = input.limitPercent ?? 5;
  const pass = vdPercent <= limit;

  const maxLength =
    zEff > 0 && input.current > 0
      ? ((limit / 100) * input.voltage * 1000) /
        (phaseFactor * input.current * zEff)
      : Infinity;

  b.step(
    'Result',
    pass ? 'PASS' : 'FAIL',
    `${percent(vdPercent)} against a ${percent(limit)} limit`,
  );

  if (!pass) {
    b.warn(
      'fail',
      'VOLTAGE_DROP_EXCEEDED',
      'Voltage drop exceeds the selected limit',
      `Calculated voltage drop is ${percent(vdPercent)} against a limit of ` +
        `${percent(limit)}. At ${amps(input.current)} this conductor size reaches ` +
        `the limit at ${metres(maxLength)} one-way. Increase the conductor size, ` +
        `shorten the run, or use conductors in parallel.`,
      refLimit,
    );
  } else if (vdPercent > limit * 0.9) {
    b.warn(
      'warning',
      'VOLTAGE_DROP_MARGINAL',
      'Voltage drop is close to the limit',
      `${percent(vdPercent)} against a ${percent(limit)} limit leaves little ` +
        `margin for cable route changes or future load growth.`,
      refLimit,
    );
  }

  if (input.voltage !== NOMINAL_VOLTAGES.singlePhase && input.phase === 'single') {
    b.assume(`Nominal single-phase supply voltage taken as ${volts(input.voltage, 0)}.`);
  }

  // mV/A/m equivalent, for cross-checking against a printed 3008.1.1 table.
  const mvPerAmpPerMetre = phaseFactor * zEff;
  b.step(
    'Equivalent mV/A/m',
    `${round(mvPerAmpPerMetre, 2)} mV/A/m`,
    `${phaseFactorText} × ${ohms(zEff)}/km`,
    'For cross-checking against a printed AS/NZS 3008.1.1 voltage drop table.',
  );

  return b.build({
    oneWayLength: oneWay,
    resistancePerKm: rPerKm,
    reactancePerKm: xPerKm,
    effectiveImpedancePerKm: zEff,
    voltageDrop: vd,
    voltageDropPercent: vdPercent,
    voltageAtLoad: vAtLoad,
    limitPercent: limit,
    pass,
    maxLengthForLimit: maxLength,
    mvPerAmpPerMetre,
  });
}

/**
 * Convenience wrapper used by the cable selector: returns just the percentage,
 * without building the full narrative. Throws on invalid input, so callers must
 * validate first.
 */
export function voltageDropPercentFor(input: VoltageDropInput): number {
  const r = calculateVoltageDrop(input);
  if (!r.ok || !r.value) {
    throw new Error(`Voltage drop calculation failed: ${r.errors.join('; ')}`);
  }
  return r.value.voltageDropPercent;
}

export { factor };
