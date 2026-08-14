import { selectCable, type CableSelectionInput } from './cableSelection';
import { sizesFor } from '../data/conductors';

const base: CableSelectionInput = {
  designCurrent: 32,
  voltage: 230,
  phase: 'single',
  material: 'copper',
  insulation: 'V-75',
  loadedConductors: 2,
  method: 'unenclosed-surface',
  ambientC: 30,
  circuitsInGroup: 1,
  length: 35,
  lengthBasis: 'one-way',
};

describe('cable selection', () => {
  it('recommends a size and explains why', () => {
    const r = selectCable(base);
    expect(r.ok).toBe(true);
    expect(r.value!.recommendedSize).toBeDefined();
    expect(r.value!.governingConstraint).toBeDefined();
  });

  // The brief is explicit: show the ladder, not just the answer.
  it('returns a PASS/FAIL verdict for every candidate size, not just the winner', () => {
    const r = selectCable(base);
    const candidates = r.value!.candidates;

    expect(candidates.length).toBe(sizesFor('copper').length);
    for (const c of candidates) {
      expect(['PASS', 'FAIL']).toContain(c.overall);
      expect(c.deratedCapacity).toBeGreaterThan(0);
      expect(typeof c.voltageDropPercent).toBe('number');
    }
    // Everything below the winner must have failed for a stated reason.
    const winnerIndex = candidates.findIndex((c) => c.size === r.value!.recommendedSize);
    for (let i = 0; i < winnerIndex; i++) {
      expect(candidates[i].overall).toBe('FAIL');
      expect(candidates[i].failureReasons.length).toBeGreaterThan(0);
    }
  });

  it('picks the smallest size that passes every constraint', () => {
    const r = selectCable(base);
    const candidates = r.value!.candidates;
    const firstPass = candidates.find((c) => c.overall === 'PASS');
    expect(r.value!.recommendedSize).toBe(firstPass!.size);
  });

  it('every candidate at or above the winner also passes capacity', () => {
    const r = selectCable(base);
    const winner = r.value!.recommendedSize!;
    for (const c of r.value!.candidates.filter((x) => x.size >= winner)) {
      expect(c.capacityVerdict).toBe('PASS');
    }
  });

  it('defaults the protective device to the next standard rating above Ib', () => {
    const r = selectCable({ ...base, designCurrent: 24 });
    expect(r.value!.deviceRating).toBe(25);
    expect(r.assumptions.some((a) => /next standard size/i.test(a))).toBe(true);
  });

  it('honours an explicit device rating', () => {
    const r = selectCable({ ...base, designCurrent: 24, deviceRating: 32 });
    expect(r.value!.deviceRating).toBe(32);
  });

  it('sizes against the device rating, not the design current', () => {
    // Same cable capacity requirement despite different design currents,
    // because both land on the same protective device.
    const a = selectCable({ ...base, designCurrent: 26, deviceRating: 32 });
    const b = selectCable({ ...base, designCurrent: 30, deviceRating: 32 });
    expect(a.value!.requiredCapacity).toBeCloseTo(b.value!.requiredCapacity, 6);
  });

  it('requires a larger cable as derating gets worse', () => {
    const easy = selectCable(base);
    const hot = selectCable({ ...base, ambientC: 55 });
    const grouped = selectCable({ ...base, ambientC: 55, circuitsInGroup: 6 });

    expect(hot.value!.deratingFactor).toBeLessThan(easy.value!.deratingFactor);
    expect(grouped.value!.deratingFactor).toBeLessThan(hot.value!.deratingFactor);
    expect(grouped.value!.recommendedSize!).toBeGreaterThanOrEqual(
      hot.value!.recommendedSize!,
    );
    expect(hot.value!.recommendedSize!).toBeGreaterThanOrEqual(
      easy.value!.recommendedSize!,
    );
  });

  it('requires a larger cable as the run gets longer', () => {
    const short = selectCable({ ...base, length: 10 });
    const long = selectCable({ ...base, length: 120 });
    expect(long.value!.recommendedSize!).toBeGreaterThan(short.value!.recommendedSize!);
  });

  it('reports voltage drop as the governing constraint on a long run', () => {
    const r = selectCable({ ...base, length: 150 });
    expect(r.value!.governingConstraint).toBe('voltage-drop');
  });

  it('reports capacity as the governing constraint on a short heavy run', () => {
    const r = selectCable({ ...base, designCurrent: 80, length: 5 });
    expect(r.value!.governingConstraint).toBe('capacity');
  });

  it('honours a minimum size rule', () => {
    const r = selectCable({ ...base, designCurrent: 6, length: 5, minimumSizeMm2: 2.5 });
    expect(r.value!.recommendedSize).toBeGreaterThanOrEqual(2.5);
    expect(r.value!.governingConstraint).toBe('minimum-size');
  });

  it('recommends an earthing conductor for the chosen size', () => {
    const r = selectCable(base);
    expect(r.value!.earthSize).toBeGreaterThan(0);
    expect(r.value!.earthSize!).toBeLessThanOrEqual(r.value!.recommendedSize!);
  });

  it('fails loudly when nothing works, rather than returning the largest size', () => {
    const r = selectCable({ ...base, designCurrent: 100, length: 5000 });
    expect(r.ok).toBe(true);
    expect(r.value!.recommendedSize).toBeUndefined();
    expect(r.warnings.some((w) => w.code === 'NO_SUITABLE_SIZE')).toBe(true);
  });

  it('flags a device rating below the design current as a failure', () => {
    const r = selectCable({ ...base, designCurrent: 40, deviceRating: 32 });
    expect(r.warnings.some((w) => w.code === 'DEVICE_UNDERSIZED')).toBe(true);
  });

  it('folds the derating working into the result', () => {
    const r = selectCable({ ...base, ambientC: 45, circuitsInGroup: 3 });
    expect(r.steps.some((s) => s.label.includes('Ambient air temperature factor'))).toBe(true);
    expect(r.steps.some((s) => s.label === 'Grouping factor')).toBe(true);
    expect(r.steps.some((s) => s.label === 'Combined rating factor')).toBe(true);
  });

  it('handles three phase with three loaded conductors', () => {
    const r = selectCable({
      ...base,
      phase: 'three',
      voltage: 400,
      loadedConductors: 3,
      designCurrent: 63,
    });
    expect(r.ok).toBe(true);
    expect(r.value!.recommendedSize).toBeDefined();
  });

  it('handles aluminium and never offers a size below 16 mm²', () => {
    const r = selectCable({ ...base, material: 'aluminium', designCurrent: 100 });
    expect(r.ok).toBe(true);
    expect(Math.min(...r.value!.candidates.map((c) => c.size))).toBe(16);
  });

  it('reports the unverified data status so the UI can warn', () => {
    const r = selectCable(base);
    expect(r.dataStatus).toBe('unverified');
  });

  it('cites the coordination and voltage drop clauses', () => {
    const r = selectCable(base);
    const locators = r.references.map((x) => x.locator);
    expect(locators).toEqual(expect.arrayContaining(['Clause 2.5.3', 'Clause 3.6.2']));
  });

  describe('input validation', () => {
    it('rejects a zero design current', () => {
      expect(selectCable({ ...base, designCurrent: 0 }).ok).toBe(false);
    });
    it('rejects a zero length', () => {
      expect(selectCable({ ...base, length: 0 }).ok).toBe(false);
    });
    it('rejects zero circuits in the group', () => {
      expect(selectCable({ ...base, circuitsInGroup: 0 }).ok).toBe(false);
    });
  });
});
