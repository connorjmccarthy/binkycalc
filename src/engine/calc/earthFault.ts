/**
 * Earth fault loop impedance and prospective short-circuit current (brief §6).
 *
 * The governing requirement is automatic disconnection of supply: the earth
 * fault loop impedance must be low enough that the protective device operates
 * within the disconnection time required for the circuit.
 */

import type { CalcResult, ConductorMaterial, PhaseConfig } from '../types';
import { builder } from '../result';
import { AS_NZS_3000_2018, AS_NZS_3017_2022, ref } from '../standards';
import { MCB_CURVES, type McbCurve } from '../data/protection';
import { hasSize, resistanceAt } from '../data/conductors';
import { OPERATING_TEMP_C } from '../data/installation';
import { SQRT3, amps, isPositive, ohms, round, volts } from '../units';

// ---------------------------------------------------------------------------
// Earth fault loop impedance
// ---------------------------------------------------------------------------

export interface FaultLoopInput {
  /** Nominal phase-to-earth voltage, volts. */
  voltage: number;
  /** External loop impedance at the origin (Ze), ohms. */
  externalImpedance: number;
  material: ConductorMaterial;
  /** Active conductor size, mm². */
  activeSize: number;
  /** Protective earth conductor size, mm². */
  earthSize: number;
  /** One-way circuit length, metres. */
  length: number;
  deviceRating: number;
  curve: McbCurve;
  /** Required disconnection time, seconds. 0.4 s is typical for final subcircuits. */
  disconnectionTime?: number;
  /** Conductor temperature for the fault calculation, °C. */
  operatingTempC?: number;
}

export interface FaultLoopOutput {
  /** Circuit conductor loop impedance R1 + R2, ohms. */
  circuitImpedance: number;
  /** Total earth fault loop impedance Zs, ohms. */
  totalImpedance: number;
  /** Prospective earth fault current, amperes. */
  faultCurrent: number;
  /** Current at which the device is guaranteed to trip magnetically, amperes. */
  requiredTripCurrent: number;
  /** Maximum Zs that still guarantees magnetic tripping, ohms. */
  maxPermittedImpedance: number;
  pass: boolean;
  /** Maximum one-way length that satisfies the loop impedance limit, metres. */
  maxLength: number;
}

export function calculateFaultLoop(input: FaultLoopInput): CalcResult<FaultLoopOutput> {
  const b = builder<FaultLoopOutput>();
  const refAds = ref(
    AS_NZS_3000_2018,
    'Clause 5.7',
    'Earth fault loop impedance and automatic disconnection',
  );
  const refVerify = ref(AS_NZS_3017_2022, 'Section 6', 'Earth fault loop impedance testing');
  b.cite(refAds, refVerify);

  if (!isPositive(input.voltage)) b.error('Voltage must be greater than zero.');
  if (input.externalImpedance < 0) b.error('External impedance cannot be negative.');
  if (!isPositive(input.length)) b.error('Circuit length must be greater than zero.');
  if (!isPositive(input.deviceRating)) b.error('Device rating must be greater than zero.');
  if (!hasSize(input.material, input.activeSize)) {
    b.error(`${input.activeSize} mm² is not a standard ${input.material} size.`);
  }
  if (!hasSize(input.material, input.earthSize)) {
    b.error(`${input.earthSize} mm² is not a standard ${input.material} size.`);
  }
  if (b.hasErrors) return b.fail();

  // Fault calculations use the conductor at its operating temperature: a hot
  // conductor has higher resistance, giving less fault current and a longer
  // disconnection time. That is the conservative case.
  const temp = input.operatingTempC ?? OPERATING_TEMP_C['V-75'];
  if (input.operatingTempC === undefined) {
    b.assume(
      `Conductors at ${temp} °C. A hot conductor has higher resistance and so ` +
        `lower fault current — this is the conservative assumption.`,
    );
  }

  const r1 = (resistanceAt(input.material, input.activeSize, temp) * input.length) / 1000;
  const r2 = (resistanceAt(input.material, input.earthSize, temp) * input.length) / 1000;
  const circuitZ = r1 + r2;
  const zs = input.externalImpedance + circuitZ;

  b.step(
    'Active conductor resistance (R1)',
    ohms(r1),
    `${round(resistanceAt(input.material, input.activeSize, temp), 4)} Ω/km × ` +
      `${input.length} m ÷ 1000`,
  );
  b.step(
    'Earth conductor resistance (R2)',
    ohms(r2),
    `${round(resistanceAt(input.material, input.earthSize, temp), 4)} Ω/km × ` +
      `${input.length} m ÷ 1000`,
  );
  b.step('Circuit loop impedance', ohms(circuitZ), 'R1 + R2');
  b.step(
    'Total earth fault loop impedance (Zs)',
    ohms(zs),
    `Ze + (R1 + R2) = ${ohms(input.externalImpedance)} + ${ohms(circuitZ)}`,
  );

  const faultCurrent = input.voltage / zs;
  b.step(
    'Prospective earth fault current',
    amps(faultCurrent, 1),
    `Uo / Zs = ${volts(input.voltage, 0)} / ${ohms(zs)}`,
  );

  const curve = MCB_CURVES[input.curve];
  const requiredTrip = input.deviceRating * curve.typical;
  const maxZs = input.voltage / requiredTrip;

  b.step(
    'Required tripping current',
    amps(requiredTrip, 0),
    `${input.deviceRating} A × ${curve.typical} (Type ${input.curve} upper magnetic limit)`,
    `Type ${input.curve}: ${curve.use}`,
  );
  b.step(
    'Maximum permitted Zs',
    ohms(maxZs),
    `Uo / (In × ${curve.typical}) = ${volts(input.voltage, 0)} / ${amps(requiredTrip, 0)}`,
  );

  const pass = zs <= maxZs;
  b.step('Result', pass ? 'PASS' : 'FAIL', `${ohms(zs)} against a limit of ${ohms(maxZs)}`);

  const rPerMetre =
    (resistanceAt(input.material, input.activeSize, temp) +
      resistanceAt(input.material, input.earthSize, temp)) /
    1000;
  const maxLength =
    rPerMetre > 0 ? Math.max(0, (maxZs - input.externalImpedance) / rPerMetre) : 0;

  if (!pass) {
    b.warn(
      'fail',
      'FAULT_LOOP_TOO_HIGH',
      'Earth fault loop impedance too high for automatic disconnection',
      `Zs of ${ohms(zs)} exceeds the ${ohms(maxZs)} needed to guarantee magnetic ` +
        `tripping of a ${input.deviceRating} A Type ${input.curve} device. Maximum ` +
        `run length at these conductor sizes is ${round(maxLength, 1)} m. Increase ` +
        `the earth conductor size, shorten the run, use a lower tripping curve, or ` +
        `provide RCD protection.`,
      refAds,
    );
  }

  b.warn(
    'info',
    'VERIFY_BY_TEST',
    'Calculated impedance must be verified by test',
    'The external loop impedance Ze is an assumption until measured. Verify the ' +
      'installed earth fault loop impedance by test before energising.',
    refVerify,
  );

  return b.build({
    circuitImpedance: round(circuitZ, 4),
    totalImpedance: round(zs, 4),
    faultCurrent: round(faultCurrent, 1),
    requiredTripCurrent: round(requiredTrip, 1),
    maxPermittedImpedance: round(maxZs, 4),
    pass,
    maxLength: round(maxLength, 1),
  });
}

// ---------------------------------------------------------------------------
// Prospective short-circuit current
// ---------------------------------------------------------------------------

export interface ShortCircuitInput {
  voltage: number;
  phase: PhaseConfig;
  /** Source impedance at the point of interest, ohms. */
  sourceImpedance: number;
}

export interface ShortCircuitOutput {
  /** Prospective short-circuit current, amperes. */
  pssc: number;
  /** Minimum device breaking capacity required, kA. */
  requiredBreakingCapacityKa: number;
}

export function calculateShortCircuit(
  input: ShortCircuitInput,
): CalcResult<ShortCircuitOutput> {
  const b = builder<ShortCircuitOutput>();
  b.cite(ref(AS_NZS_3000_2018, 'Clause 2.5.4', 'Fault current protection'));

  if (!isPositive(input.voltage)) b.error('Voltage must be greater than zero.');
  if (!isPositive(input.sourceImpedance)) {
    b.error('Source impedance must be greater than zero.');
  }
  if (b.hasErrors) return b.fail();

  // Three-phase symmetrical fault current uses the phase voltage, i.e. the
  // line-to-line voltage divided by √3.
  const driving = input.phase === 'three' ? input.voltage / SQRT3 : input.voltage;
  const pssc = driving / input.sourceImpedance;

  b.step(
    'Driving voltage',
    volts(driving),
    input.phase === 'three'
      ? `${volts(input.voltage, 0)} / √3 (phase voltage for a symmetrical three-phase fault)`
      : `${volts(input.voltage, 0)} phase to neutral`,
  );
  b.step(
    'Prospective short-circuit current',
    `${round(pssc / 1000, 2)} kA`,
    `${volts(driving)} / ${ohms(input.sourceImpedance)}`,
  );

  const required = Math.ceil((pssc / 1000) * 10) / 10;
  b.step(
    'Minimum breaking capacity',
    `${required} kA`,
    'Every protective device at this point must have at least this breaking capacity',
  );

  if (pssc > 10000) {
    b.warn(
      'warning',
      'HIGH_FAULT_LEVEL',
      'High prospective fault current',
      `${round(pssc / 1000, 1)} kA exceeds the 6 kA breaking capacity of many ` +
        `domestic MCBs. Confirm the breaking capacity of every device, or provide ` +
        `back-up protection.`,
    );
  }

  return b.build({
    pssc: round(pssc, 0),
    requiredBreakingCapacityKa: required,
  });
}
