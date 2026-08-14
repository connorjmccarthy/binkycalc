import { calculateDerating, type DeratingInput } from './derating';

const base: DeratingInput = {
  insulation: 'V-75',
  method: 'unenclosed-surface',
  ambientC: 30,
  circuitsInGroup: 1,
};

describe('cable derating', () => {
  it('gives unity at the reference conditions with no grouping', () => {
    const r = calculateDerating(base);
    expect(r.ok).toBe(true);
    expect(r.value!.totalFactor).toBeCloseTo(1, 6);
  });

  it('derates above the base ambient and uprates below it', () => {
    const hot = calculateDerating({ ...base, ambientC: 50 });
    const cold = calculateDerating({ ...base, ambientC: 20 });
    expect(hot.value!.totalFactor).toBeLessThan(1);
    expect(cold.value!.totalFactor).toBeGreaterThan(1);
  });

  it('interpolates between tabulated ambient temperatures', () => {
    const at35 = calculateDerating({ ...base, ambientC: 35 }).value!.totalFactor;
    const at40 = calculateDerating({ ...base, ambientC: 40 }).value!.totalFactor;
    const at375 = calculateDerating({ ...base, ambientC: 37.5 }).value!.totalFactor;
    expect(at375).toBeCloseTo((at35 + at40) / 2, 4);
  });

  it('multiplies factors together', () => {
    const ambientOnly = calculateDerating({ ...base, ambientC: 45 }).value!.totalFactor;
    const groupOnly = calculateDerating({ ...base, circuitsInGroup: 4 }).value!.totalFactor;
    const both = calculateDerating({
      ...base,
      ambientC: 45,
      circuitsInGroup: 4,
    }).value!.totalFactor;
    expect(both).toBeCloseTo(ambientOnly * groupOnly, 4);
  });

  it('uses step lookup for grouping, not interpolation', () => {
    // 4 and 4.4 circuits must give the same factor: grouping is "N or more".
    const four = calculateDerating({ ...base, circuitsInGroup: 4 }).value!.totalFactor;
    const alsoFour = calculateDerating({ ...base, circuitsInGroup: 4.4 }).value!.totalFactor;
    expect(alsoFour).toBe(four);
  });

  it('derates more heavily as circuits are added', () => {
    const factors = [1, 2, 3, 6, 12].map(
      (n) => calculateDerating({ ...base, circuitsInGroup: n }).value!.totalFactor,
    );
    for (let i = 1; i < factors.length; i++) {
      expect(factors[i]).toBeLessThan(factors[i - 1]);
    }
  });

  it('derates less for spaced arrangements than enclosed ones', () => {
    const enclosed = calculateDerating({
      ...base,
      circuitsInGroup: 6,
      groupingArrangement: 'enclosed',
    }).value!.totalFactor;
    const spaced = calculateDerating({
      ...base,
      circuitsInGroup: 6,
      groupingArrangement: 'spaced',
    }).value!.totalFactor;
    expect(spaced).toBeGreaterThan(enclosed);
  });

  it('derates X-90 less than V-75 at the same high ambient', () => {
    const v75 = calculateDerating({ ...base, ambientC: 55 }).value!.totalFactor;
    const x90 = calculateDerating({
      ...base,
      insulation: 'X-90',
      ambientC: 55,
    }).value!.totalFactor;
    expect(x90).toBeGreaterThan(v75);
  });

  it('applies depth and soil factors only for buried methods', () => {
    const air = calculateDerating({ ...base, burialDepthM: 1.5, soilResistivity: 2.5 });
    expect(air.value!.components.map((c) => c.id)).not.toContain('depth');

    const buried = calculateDerating({
      ...base,
      method: 'buried-direct',
      ambientC: 25,
      burialDepthM: 1.5,
      soilResistivity: 2.5,
    });
    const ids = buried.value!.components.map((c) => c.id);
    expect(ids).toContain('depth');
    expect(ids).toContain('soil');
    expect(buried.value!.totalFactor).toBeLessThan(1);
  });

  it('uses soil temperature base for buried runs', () => {
    // 25 °C is the base for buried, so the ambient factor is unity there.
    const r = calculateDerating({ ...base, method: 'buried-direct', ambientC: 25 });
    const ambient = r.value!.components.find((c) => c.id === 'ambient')!;
    expect(ambient.factor).toBeCloseTo(1, 6);
    expect(ambient.label).toBe('Soil temperature');
  });

  it('states assumptions for unsupplied burial parameters', () => {
    const r = calculateDerating({ ...base, method: 'buried-direct', ambientC: 25 });
    expect(r.assumptions.some((a) => /burial depth/i.test(a))).toBe(true);
    expect(r.assumptions.some((a) => /thermal resistivity/i.test(a))).toBe(true);
  });

  it('warns when the ambient is off the end of the table', () => {
    const r = calculateDerating({ ...base, ambientC: 95 });
    expect(r.warnings.some((w) => w.code === 'AMBIENT_OUT_OF_RANGE')).toBe(true);
  });

  it('warns when the combined factor is severe', () => {
    const r = calculateDerating({ ...base, ambientC: 60, circuitsInGroup: 9 });
    expect(r.value!.totalFactor).toBeLessThan(0.5);
    expect(r.warnings.some((w) => w.code === 'SEVERE_DERATING')).toBe(true);
  });

  it('rejects a group count below 1', () => {
    expect(calculateDerating({ ...base, circuitsInGroup: 0 }).ok).toBe(false);
  });
});
