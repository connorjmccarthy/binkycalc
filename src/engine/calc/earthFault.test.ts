import { calculateFaultLoop, calculateShortCircuit, type FaultLoopInput } from './earthFault';
import { resistanceAt } from '../data/conductors';
import { SQRT3 } from '../units';

const base: FaultLoopInput = {
  voltage: 230,
  externalImpedance: 0.35,
  material: 'copper',
  activeSize: 2.5,
  earthSize: 2.5,
  length: 30,
  deviceRating: 20,
  curve: 'C',
};

describe('earth fault loop impedance', () => {
  it('matches a hand calculation of Zs', () => {
    const r75 = resistanceAt('copper', 2.5, 75);
    const expectedR = (r75 * 30) / 1000;
    const r = calculateFaultLoop(base);

    expect(r.value!.circuitImpedance).toBeCloseTo(expectedR * 2, 4);
    expect(r.value!.totalImpedance).toBeCloseTo(0.35 + expectedR * 2, 4);
  });

  it('computes fault current as Uo / Zs', () => {
    const r = calculateFaultLoop(base);
    expect(r.value!.faultCurrent).toBeCloseTo(230 / r.value!.totalImpedance, 1);
  });

  it('uses the curve multiplier for the required trip current', () => {
    const b = calculateFaultLoop({ ...base, curve: 'B' });
    const c = calculateFaultLoop({ ...base, curve: 'C' });
    const d = calculateFaultLoop({ ...base, curve: 'D' });

    expect(b.value!.requiredTripCurrent).toBe(20 * 5);
    expect(c.value!.requiredTripCurrent).toBe(20 * 10);
    expect(d.value!.requiredTripCurrent).toBe(20 * 20);
    // A higher curve needs a lower loop impedance.
    expect(d.value!.maxPermittedImpedance).toBeLessThan(c.value!.maxPermittedImpedance);
    expect(c.value!.maxPermittedImpedance).toBeLessThan(b.value!.maxPermittedImpedance);
  });

  it('passes a short run and fails a long one', () => {
    const short = calculateFaultLoop({ ...base, length: 10 });
    const long = calculateFaultLoop({ ...base, length: 300 });
    expect(short.value!.pass).toBe(true);
    expect(long.value!.pass).toBe(false);
    expect(long.warnings.some((w) => w.code === 'FAULT_LOOP_TOO_HIGH')).toBe(true);
  });

  it('computes a maximum length that is self-consistent', () => {
    const r = calculateFaultLoop({ ...base, length: 300 });
    const atMax = calculateFaultLoop({ ...base, length: r.value!.maxLength });
    expect(atMax.value!.totalImpedance).toBeCloseTo(atMax.value!.maxPermittedImpedance, 2);
  });

  it('improves with a larger earth conductor', () => {
    const small = calculateFaultLoop({ ...base, earthSize: 1.5 });
    const large = calculateFaultLoop({ ...base, earthSize: 4 });
    expect(large.value!.totalImpedance).toBeLessThan(small.value!.totalImpedance);
    expect(large.value!.faultCurrent).toBeGreaterThan(small.value!.faultCurrent);
  });

  it('uses the conservative hot-conductor assumption', () => {
    const r = calculateFaultLoop(base);
    expect(r.assumptions.some((a) => /conservative/i.test(a))).toBe(true);

    const cold = calculateFaultLoop({ ...base, operatingTempC: 20 });
    expect(cold.value!.totalImpedance).toBeLessThan(r.value!.totalImpedance);
  });

  it('always reminds the user to verify by test', () => {
    const r = calculateFaultLoop(base);
    expect(r.warnings.some((w) => w.code === 'VERIFY_BY_TEST')).toBe(true);
  });

  it('cites the disconnection and testing standards', () => {
    const r = calculateFaultLoop(base);
    const designations = r.references.map((x) => x.standard.designation);
    expect(designations).toContain('AS/NZS 3000');
    expect(designations).toContain('AS/NZS 3017');
  });

  it('rejects a non-standard conductor size', () => {
    expect(calculateFaultLoop({ ...base, earthSize: 3 }).ok).toBe(false);
  });

  it('rejects a negative external impedance', () => {
    expect(calculateFaultLoop({ ...base, externalImpedance: -1 }).ok).toBe(false);
  });
});

describe('prospective short-circuit current', () => {
  it('uses the phase voltage for a three-phase fault', () => {
    const r = calculateShortCircuit({
      voltage: 400,
      phase: 'three',
      sourceImpedance: 0.05,
    });
    expect(r.value!.pssc).toBeCloseTo(400 / SQRT3 / 0.05, 0);
  });

  it('uses the full voltage for single phase', () => {
    const r = calculateShortCircuit({
      voltage: 230,
      phase: 'single',
      sourceImpedance: 0.05,
    });
    expect(r.value!.pssc).toBeCloseTo(230 / 0.05, 0);
  });

  it('rounds the required breaking capacity up', () => {
    const r = calculateShortCircuit({
      voltage: 230, phase: 'single', sourceImpedance: 0.05,
    });
    expect(r.value!.requiredBreakingCapacityKa * 1000).toBeGreaterThanOrEqual(r.value!.pssc);
  });

  it('warns above the typical domestic MCB breaking capacity', () => {
    const r = calculateShortCircuit({
      voltage: 230, phase: 'single', sourceImpedance: 0.01,
    });
    expect(r.warnings.some((w) => w.code === 'HIGH_FAULT_LEVEL')).toBe(true);
  });

  it('rejects a zero source impedance rather than returning infinity', () => {
    const r = calculateShortCircuit({ voltage: 230, phase: 'single', sourceImpedance: 0 });
    expect(r.ok).toBe(false);
  });
});
