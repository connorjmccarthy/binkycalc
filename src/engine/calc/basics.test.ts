import {
  calculatePower,
  calculatePowerFactorCorrection,
  solveOhmsLaw,
} from './basics';
import { SQRT3 } from '../units';

describe("Ohm's law", () => {
  it('solves from voltage and current', () => {
    const r = solveOhmsLaw({ voltage: 230, current: 10 });
    expect(r.value!.resistance).toBeCloseTo(23, 6);
    expect(r.value!.power).toBeCloseTo(2300, 6);
  });

  it('solves from voltage and resistance', () => {
    const r = solveOhmsLaw({ voltage: 230, resistance: 23 });
    expect(r.value!.current).toBeCloseTo(10, 6);
    expect(r.value!.power).toBeCloseTo(2300, 6);
  });

  it('solves from power and voltage', () => {
    const r = solveOhmsLaw({ power: 2300, voltage: 230 });
    expect(r.value!.current).toBeCloseTo(10, 6);
    expect(r.value!.resistance).toBeCloseTo(23, 6);
  });

  it('solves from current and resistance', () => {
    const r = solveOhmsLaw({ current: 10, resistance: 23 });
    expect(r.value!.voltage).toBeCloseTo(230, 6);
    expect(r.value!.power).toBeCloseTo(2300, 6);
  });

  it('solves from power and resistance', () => {
    const r = solveOhmsLaw({ power: 2300, resistance: 23 });
    expect(r.value!.voltage).toBeCloseTo(230, 4);
    expect(r.value!.current).toBeCloseTo(10, 4);
  });

  it('solves from power and current', () => {
    const r = solveOhmsLaw({ power: 2300, current: 10 });
    expect(r.value!.voltage).toBeCloseTo(230, 6);
    expect(r.value!.resistance).toBeCloseTo(23, 6);
  });

  it('is self-consistent across every pair of inputs', () => {
    const truth = { voltage: 240, current: 12, resistance: 20, power: 2880 };
    const pairs: Array<[keyof typeof truth, keyof typeof truth]> = [
      ['voltage', 'current'],
      ['voltage', 'resistance'],
      ['voltage', 'power'],
      ['current', 'resistance'],
      ['current', 'power'],
      ['resistance', 'power'],
    ];
    for (const [a, b] of pairs) {
      const r = solveOhmsLaw({ [a]: truth[a], [b]: truth[b] });
      expect(r.value!.voltage).toBeCloseTo(truth.voltage, 3);
      expect(r.value!.current).toBeCloseTo(truth.current, 3);
      expect(r.value!.resistance).toBeCloseTo(truth.resistance, 3);
      expect(r.value!.power).toBeCloseTo(truth.power, 2);
    }
  });

  it('requires two inputs', () => {
    expect(solveOhmsLaw({ voltage: 230 }).ok).toBe(false);
    expect(solveOhmsLaw({}).ok).toBe(false);
  });

  it('rejects zero inputs that would divide by zero', () => {
    expect(solveOhmsLaw({ voltage: 230, current: 0 }).ok).toBe(false);
  });
});

describe('power and current', () => {
  it('converts single-phase power to current', () => {
    const r = calculatePower({ phase: 'single', voltage: 230, power: 4600 });
    expect(r.value!.current).toBeCloseTo(20, 4);
  });

  it('converts three-phase power to current using √3', () => {
    const r = calculatePower({ phase: 'three', voltage: 400, power: 10000 });
    expect(r.value!.current).toBeCloseTo(10000 / (SQRT3 * 400), 4);
  });

  it('converts current back to power', () => {
    const r = calculatePower({ phase: 'three', voltage: 400, current: 20, powerFactor: 0.85 });
    expect(r.value!.realPower).toBeCloseTo(SQRT3 * 400 * 20 * 0.85, 3);
  });

  it('round-trips power to current and back', () => {
    const forward = calculatePower({
      phase: 'three', voltage: 400, power: 15000, powerFactor: 0.8,
    });
    const back = calculatePower({
      phase: 'three', voltage: 400, current: forward.value!.current, powerFactor: 0.8,
    });
    expect(back.value!.realPower).toBeCloseTo(15000, 1);
  });

  it('draws more current at a lower power factor', () => {
    const unity = calculatePower({ phase: 'single', voltage: 230, power: 2300, powerFactor: 1 });
    const lagging = calculatePower({ phase: 'single', voltage: 230, power: 2300, powerFactor: 0.7 });
    expect(lagging.value!.current).toBeGreaterThan(unity.value!.current);
  });

  it('satisfies the power triangle', () => {
    const r = calculatePower({ phase: 'three', voltage: 400, current: 30, powerFactor: 0.8 });
    const { realPower: p, apparentPower: s, reactivePower: q } = r.value!;
    expect(p * p + q * q).toBeCloseTo(s * s, 0);
    expect(p / s).toBeCloseTo(0.8, 4);
  });

  it('accounts for motor efficiency when converting shaft power', () => {
    const ideal = calculatePower({ phase: 'three', voltage: 400, power: 7500 });
    const real = calculatePower({ phase: 'three', voltage: 400, power: 7500, efficiency: 0.85 });
    expect(real.value!.current).toBeCloseTo(ideal.value!.current / 0.85, 4);
  });

  it('warns about low power factor', () => {
    const r = calculatePower({ phase: 'three', voltage: 400, current: 30, powerFactor: 0.6 });
    expect(r.warnings.some((w) => w.code === 'LOW_POWER_FACTOR')).toBe(true);
  });

  it('rejects both power and current together', () => {
    const r = calculatePower({ phase: 'single', voltage: 230, power: 2300, current: 10 });
    expect(r.ok).toBe(false);
  });

  it('rejects neither power nor current', () => {
    expect(calculatePower({ phase: 'single', voltage: 230 }).ok).toBe(false);
  });

  it('states the voltage and power factor it assumed', () => {
    const r = calculatePower({ phase: 'single', power: 2300 });
    expect(r.assumptions.some((a) => /230 V/.test(a))).toBe(true);
    expect(r.assumptions.some((a) => /power factor/i.test(a))).toBe(true);
  });
});

describe('power factor correction', () => {
  it('computes the kVAr needed to reach a target', () => {
    const r = calculatePowerFactorCorrection({
      realPowerW: 100000,
      existingPf: 0.7,
      targetPf: 0.95,
      voltage: 400,
      phase: 'three',
    });
    const expected = 100 * (Math.tan(Math.acos(0.7)) - Math.tan(Math.acos(0.95)));
    expect(r.value!.kvarRequired).toBeCloseTo(expected, 2);
  });

  it('reduces the line current', () => {
    const r = calculatePowerFactorCorrection({
      realPowerW: 50000,
      existingPf: 0.75,
      targetPf: 0.95,
      voltage: 400,
      phase: 'three',
    });
    expect(r.value!.currentAfter).toBeLessThan(r.value!.currentBefore);
    expect(r.value!.currentReduction).toBeCloseTo(
      r.value!.currentBefore - r.value!.currentAfter,
      2,
    );
  });

  it('rejects a target no better than the existing power factor', () => {
    const r = calculatePowerFactorCorrection({
      realPowerW: 50000, existingPf: 0.9, targetPf: 0.85, voltage: 400, phase: 'three',
    });
    expect(r.ok).toBe(false);
  });

  it('warns about harmonics', () => {
    const r = calculatePowerFactorCorrection({
      realPowerW: 50000, existingPf: 0.7, targetPf: 0.95, voltage: 400, phase: 'three',
    });
    expect(r.warnings.some((w) => w.code === 'PFC_HARMONICS')).toBe(true);
  });
});
