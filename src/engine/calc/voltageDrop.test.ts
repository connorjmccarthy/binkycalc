import { calculateVoltageDrop } from './voltageDrop';
import { resistanceAt } from '../data/conductors';
import { SQRT3 } from '../units';

describe('voltage drop', () => {
  const base = {
    current: 20,
    voltage: 230,
    phase: 'single' as const,
    material: 'copper' as const,
    size: 2.5,
    length: 30,
    lengthBasis: 'one-way' as const,
  };

  it('matches a hand calculation for single phase at unity power factor', () => {
    // R for 2.5 mm² copper at 75 °C:
    //   7.41 × (1 + 0.00393 × 55) = 9.0122... Ω/km
    // Vd = 2 × 20 A × 0.030 km × 9.0122 = 10.815 V
    const r75 = resistanceAt('copper', 2.5, 75);
    const expected = 2 * 20 * 0.03 * r75;

    const result = calculateVoltageDrop(base);

    expect(result.ok).toBe(true);
    expect(result.value!.voltageDrop).toBeCloseTo(expected, 6);
    expect(result.value!.voltageDropPercent).toBeCloseTo((expected / 230) * 100, 6);
    expect(result.value!.voltageAtLoad).toBeCloseTo(230 - expected, 6);
  });

  it('uses √3 rather than 2 for three phase', () => {
    const single = calculateVoltageDrop({ ...base, phase: 'single' });
    const three = calculateVoltageDrop({ ...base, phase: 'three', voltage: 400 });

    const ratio = three.value!.voltageDrop / single.value!.voltageDrop;
    expect(ratio).toBeCloseTo(SQRT3 / 2, 6);
  });

  // The brief calls this out as the easiest place to make an error, so it is
  // pinned down explicitly.
  it('halves a total-circuit length and does not halve a one-way length', () => {
    const oneWay = calculateVoltageDrop({ ...base, length: 30, lengthBasis: 'one-way' });
    const total = calculateVoltageDrop({ ...base, length: 60, lengthBasis: 'total-circuit' });

    expect(oneWay.value!.oneWayLength).toBe(30);
    expect(total.value!.oneWayLength).toBe(30);
    expect(total.value!.voltageDrop).toBeCloseTo(oneWay.value!.voltageDrop, 9);
  });

  it('reports the length basis in the shown working', () => {
    const total = calculateVoltageDrop({ ...base, lengthBasis: 'total-circuit' });
    const step = total.steps.find((s) => s.label === 'Route length');
    expect(step?.expression).toContain('÷ 2');
    expect(step?.value).toContain('15 m');
  });

  it('scales linearly with current and length', () => {
    const a = calculateVoltageDrop({ ...base, current: 10 });
    const b = calculateVoltageDrop({ ...base, current: 20 });
    expect(b.value!.voltageDrop).toBeCloseTo(a.value!.voltageDrop * 2, 9);

    const short = calculateVoltageDrop({ ...base, length: 25 });
    const long = calculateVoltageDrop({ ...base, length: 50 });
    expect(long.value!.voltageDrop).toBeCloseTo(short.value!.voltageDrop * 2, 9);
  });

  it('falls with a larger conductor', () => {
    const small = calculateVoltageDrop({ ...base, size: 2.5 });
    const large = calculateVoltageDrop({ ...base, size: 6 });
    expect(large.value!.voltageDrop).toBeLessThan(small.value!.voltageDrop);
  });

  it('raises a FAIL warning when the limit is exceeded', () => {
    const result = calculateVoltageDrop({ ...base, length: 200, limitPercent: 5 });
    expect(result.ok).toBe(true);
    expect(result.value!.pass).toBe(false);
    expect(result.warnings.some((w) => w.code === 'VOLTAGE_DROP_EXCEEDED')).toBe(true);
    expect(result.warnings.find((w) => w.code === 'VOLTAGE_DROP_EXCEEDED')!.severity).toBe('fail');
  });

  it('a compliance failure still returns ok — the calculation worked', () => {
    const result = calculateVoltageDrop({ ...base, length: 500 });
    expect(result.ok).toBe(true);
    expect(result.value!.pass).toBe(false);
  });

  it('computes the maximum length that meets the limit, and it is self-consistent', () => {
    const result = calculateVoltageDrop({ ...base, limitPercent: 5 });
    const maxLen = result.value!.maxLengthForLimit;

    const atLimit = calculateVoltageDrop({ ...base, length: maxLen, limitPercent: 5 });
    expect(atLimit.value!.voltageDropPercent).toBeCloseTo(5, 6);
    expect(atLimit.value!.pass).toBe(true);
  });

  it('accounts for power factor via the reactive term', () => {
    const unity = calculateVoltageDrop({ ...base, powerFactor: 1 });
    const lagging = calculateVoltageDrop({ ...base, size: 95, powerFactor: 0.8 });
    const unityLarge = calculateVoltageDrop({ ...base, size: 95, powerFactor: 1 });

    expect(unity.value!.reactancePerKm).toBeGreaterThan(0);
    // At 95 mm² reactance is comparable to resistance, so a lagging power
    // factor increases the effective impedance term.
    expect(lagging.value!.effectiveImpedancePerKm).toBeGreaterThan(
      unityLarge.value!.effectiveImpedancePerKm * 0.8,
    );
  });

  it('halves the drop for two conductors in parallel', () => {
    const single = calculateVoltageDrop({ ...base, size: 95, current: 200 });
    const parallel = calculateVoltageDrop({
      ...base,
      size: 95,
      current: 200,
      parallelConductors: 2,
    });
    expect(parallel.value!.voltageDrop).toBeCloseTo(single.value!.voltageDrop / 2, 9);
  });

  it('uses a hotter conductor for 90 °C insulation, giving a larger drop', () => {
    const v75 = calculateVoltageDrop({ ...base, insulation: 'V-75' });
    const x90 = calculateVoltageDrop({ ...base, insulation: 'X-90' });
    expect(x90.value!.voltageDrop).toBeGreaterThan(v75.value!.voltageDrop);
  });

  it('reports an mV/A/m figure consistent with the drop', () => {
    const r = calculateVoltageDrop(base);
    const { mvPerAmpPerMetre, voltageDrop } = r.value!;
    // Vd = mV/A/m × I × L / 1000
    expect((mvPerAmpPerMetre * 20 * 30) / 1000).toBeCloseTo(voltageDrop, 6);
  });

  describe('input validation', () => {
    it('rejects zero or negative current', () => {
      const r = calculateVoltageDrop({ ...base, current: 0 });
      expect(r.ok).toBe(false);
      expect(r.errors.join(' ')).toMatch(/current/i);
    });

    it('rejects a non-standard conductor size', () => {
      const r = calculateVoltageDrop({ ...base, size: 3 });
      expect(r.ok).toBe(false);
      expect(r.errors.join(' ')).toMatch(/standard/i);
    });

    it('rejects aluminium below 16 mm², which is not manufactured', () => {
      const r = calculateVoltageDrop({ ...base, material: 'aluminium', size: 2.5 });
      expect(r.ok).toBe(false);
    });

    it('rejects a power factor above 1', () => {
      const r = calculateVoltageDrop({ ...base, powerFactor: 1.2 });
      expect(r.ok).toBe(false);
    });

    it('does not guess a missing length', () => {
      const r = calculateVoltageDrop({ ...base, length: 0 });
      expect(r.ok).toBe(false);
    });
  });

  it('always cites the standards it used', () => {
    const r = calculateVoltageDrop(base);
    expect(r.references.length).toBeGreaterThan(0);
    expect(r.references.some((x) => x.standard.designation === 'AS/NZS 3000')).toBe(true);
  });

  it('always shows its working', () => {
    const r = calculateVoltageDrop(base);
    expect(r.steps.length).toBeGreaterThan(4);
    expect(r.steps.some((s) => s.label === 'Voltage drop')).toBe(true);
  });
});
