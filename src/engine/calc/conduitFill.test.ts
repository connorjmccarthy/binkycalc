import { calculateConduitFill } from './conduitFill';
import { cableDiameter, conduitSizes } from '../data/conduit';

describe('conduit fill', () => {
  it('computes space factor from cable and conduit areas', () => {
    const r = calculateConduitFill({
      conduitNominal: 20,
      cables: [{ size: 2.5, form: 'single', quantity: 3 }],
      runType: 'straight',
    });

    const od = cableDiameter(2.5, 'single')!;
    const cableArea = 3 * Math.PI * Math.pow(od / 2, 2);
    const id = conduitSizes().find((c) => c.nominal === 20)!.internalDiameter;
    const conduitArea = Math.PI * Math.pow(id / 2, 2);

    expect(r.ok).toBe(true);
    expect(r.value!.totalCableArea).toBeCloseTo(cableArea, 1);
    expect(r.value!.conduitArea).toBeCloseTo(conduitArea, 1);
    expect(r.value!.spaceFactor).toBeCloseTo(cableArea / conduitArea, 3);
  });

  it('passes a lightly filled conduit and fails an overfilled one', () => {
    const ok = calculateConduitFill({
      conduitNominal: 25,
      cables: [{ size: 2.5, form: 'single', quantity: 3 }],
      runType: 'straight',
    });
    expect(ok.value!.pass).toBe(true);

    const overfull = calculateConduitFill({
      conduitNominal: 20,
      cables: [{ size: 6, form: 'single', quantity: 12 }],
      runType: 'straight',
    });
    expect(overfull.value!.pass).toBe(false);
    expect(overfull.warnings.some((w) => w.code === 'CONDUIT_OVERFILLED')).toBe(true);
  });

  it('tightens the limit as bends are added', () => {
    const limits = (['straight', 'oneBend', 'twoBends', 'threeBends'] as const).map(
      (runType) =>
        calculateConduitFill({
          conduitNominal: 25,
          cables: [{ size: 2.5, form: 'single', quantity: 4 }],
          runType,
        }).value!.spaceFactorLimit,
    );
    for (let i = 1; i < limits.length; i++) {
      expect(limits[i]).toBeLessThan(limits[i - 1]);
    }
  });

  it('sizes the conduit when none is given', () => {
    const r = calculateConduitFill({
      cables: [{ size: 4, form: 'single', quantity: 6 }],
      runType: 'straight',
    });
    expect(r.ok).toBe(true);
    expect(r.value!.recommendedConduit).toBeGreaterThan(0);

    // The recommendation must actually pass when checked.
    const check = calculateConduitFill({
      conduitNominal: r.value!.recommendedConduit,
      cables: [{ size: 4, form: 'single', quantity: 6 }],
      runType: 'straight',
    });
    expect(check.value!.pass).toBe(true);
  });

  it('recommends the smallest conduit that fits, not merely one that fits', () => {
    const r = calculateConduitFill({
      cables: [{ size: 2.5, form: 'single', quantity: 5 }],
      runType: 'straight',
    });
    const recommended = r.value!.recommendedConduit!;
    const sizes = conduitSizes().map((c) => c.nominal);
    const smaller = sizes.filter((s) => s < recommended);
    for (const s of smaller) {
      const check = calculateConduitFill({
        conduitNominal: s,
        cables: [{ size: 2.5, form: 'single', quantity: 5 }],
        runType: 'straight',
      });
      expect(check.value!.pass).toBe(false);
    }
  });

  it('handles a mixed bundle', () => {
    const r = calculateConduitFill({
      conduitNominal: 32,
      cables: [
        { size: 2.5, form: 'single', quantity: 6 },
        { size: 4, form: 'single', quantity: 3 },
        { size: 1.5, form: 'single', quantity: 2 },
      ],
      runType: 'oneBend',
    });
    expect(r.ok).toBe(true);
    expect(r.value!.cableCount).toBe(11);
    expect(r.value!.lines).toHaveLength(3);
  });

  it('reminds the user that fitting is not the same as being rated', () => {
    const r = calculateConduitFill({
      conduitNominal: 32,
      cables: [{ size: 2.5, form: 'flat2c', quantity: 4 }],
      runType: 'straight',
    });
    expect(r.warnings.some((w) => w.code === 'GROUPING_REMINDER')).toBe(true);
  });

  it('states the conservative flat-cable assumption', () => {
    const r = calculateConduitFill({
      conduitNominal: 32,
      cables: [{ size: 2.5, form: 'flat2c', quantity: 2 }],
      runType: 'straight',
    });
    expect(r.assumptions.some((a) => /flat cables are treated as circles/i.test(a))).toBe(true);
  });

  it('rejects a cable form that is not manufactured in that size', () => {
    const r = calculateConduitFill({
      conduitNominal: 50,
      cables: [{ size: 95, form: 'flat2c', quantity: 1 }],
      runType: 'straight',
    });
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toMatch(/no diameter data/i);
  });

  it('rejects an unknown conduit size', () => {
    const r = calculateConduitFill({
      conduitNominal: 22,
      cables: [{ size: 2.5, form: 'single', quantity: 2 }],
      runType: 'straight',
    });
    expect(r.ok).toBe(false);
  });

  it('requires at least one cable', () => {
    expect(calculateConduitFill({ cables: [], runType: 'straight' }).ok).toBe(false);
  });

  it('fails clearly when nothing large enough exists', () => {
    const r = calculateConduitFill({
      cables: [{ size: 630, form: 'circular', quantity: 20 }],
      runType: 'threeBends',
    });
    expect(r.warnings.some((w) => w.code === 'NO_CONDUIT_FITS')).toBe(true);
  });
});
