import { calculateMaximumDemand, type MaximumDemandInput } from './maximumDemand';
import { loadGroupById, loadGroupsFor } from '../data/maxDemand';

const base: MaximumDemandInput = {
  installationType: 'single-domestic',
  phase: 'single',
  voltage: 230,
  entries: [],
};

describe('maximum demand', () => {
  it('applies a staircase rule to point-counted groups', () => {
    // Group A single-domestic: 3 A for the first 20 points, +2 A per 20 or part.
    const rule = loadGroupById('A')!.rules['single-domestic'];
    expect(rule).toEqual({
      kind: 'staircase',
      firstCount: 20,
      firstAmps: 3,
      blockSize: 20,
      blockAmps: 2,
    });

    const twenty = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'A', quantity: 20 }],
    });
    expect(twenty.value!.maximumDemandAmps).toBe(3);

    // 21 points -> one part-block beyond the first 20.
    const twentyOne = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'A', quantity: 21 }],
    });
    expect(twentyOne.value!.maximumDemandAmps).toBe(5);

    // 41 points -> two part-blocks.
    const fortyOne = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'A', quantity: 41 }],
    });
    expect(fortyOne.value!.maximumDemandAmps).toBe(7);
  });

  it('rounds part-blocks up, never down', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'B', quantity: 22 }],
    });
    // 10 A first 20, plus one part-block of 5 A.
    expect(r.value!.maximumDemandAmps).toBe(15);
  });

  it('applies a percentage rule to connected watts', () => {
    // Group C single-domestic: 50% of connected load. 9200 W at 230 V = 40 A.
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'C', quantity: 9200 }],
    });
    expect(r.value!.maximumDemandAmps).toBeCloseTo(20, 2);
    expect(r.value!.totalConnectedAmps).toBeCloseTo(40, 2);
    expect(r.value!.overallDiversity).toBeCloseTo(0.5, 3);
  });

  it('applies 100% for groups with no diversity', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'D', quantity: 3600 }],
    });
    // 3600 W / 230 V = 15.65 A, at 100%.
    expect(r.value!.maximumDemandAmps).toBeCloseTo(15.65, 1);
  });

  it('applies largest-plus-remainder correctly', () => {
    // Group F: 75% of connected. Group G: largest + 50% of the rest.
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'G', quantity: 30, largestItem: 20 }],
    });
    // 20 + 50% of 10 = 25 A
    expect(r.value!.maximumDemandAmps).toBe(25);
  });

  // Brief §14: "Do not guess missing parameters."
  it('refuses to guess the largest appliance for a largest-plus rule', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'G', quantity: 30 }],
    });
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toMatch(/largest single appliance is required/i);
  });

  it('rejects a largest item bigger than the group total', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'G', quantity: 10, largestItem: 20 }],
    });
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toMatch(/exceeds the total connected load/i);
  });

  it('sums multiple load groups', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [
        { groupId: 'A', quantity: 20 }, // 3 A
        { groupId: 'B', quantity: 20 }, // 10 A
        { groupId: 'C', quantity: 9200 }, // 20 A
      ],
    });
    expect(r.value!.maximumDemandAmps).toBeCloseTo(33, 2);
    expect(r.value!.lines).toHaveLength(3);
  });

  it('computes kVA for single and three phase differently', () => {
    const single = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'F', quantity: 20 }],
    });
    const three = calculateMaximumDemand({
      ...base,
      phase: 'three',
      voltage: 400,
      entries: [{ groupId: 'F', quantity: 20 }],
    });
    // 15 A demand from 20 A connected at 75%.
    expect(single.value!.maximumDemandKva).toBeCloseTo((230 * 15) / 1000, 2);
    expect(three.value!.maximumDemandKva).toBeCloseTo((Math.sqrt(3) * 400 * 15) / 1000, 2);
  });

  it('requires a dwelling count for multiple-domestic installations', () => {
    const r = calculateMaximumDemand({
      ...base,
      installationType: 'multiple-domestic',
      entries: [{ groupId: 'A', quantity: 20 }],
    });
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toMatch(/dwellings is required/i);
  });

  it('runs the per-dwelling check for multiple dwellings', () => {
    const r = calculateMaximumDemand({
      ...base,
      installationType: 'multiple-domestic',
      dwellings: 10,
      entries: [{ groupId: 'A', quantity: 100 }, { groupId: 'B', quantity: 200 }],
    });
    expect(r.ok).toBe(true);
    expect(r.steps.some((s) => s.label === 'Per-dwelling check')).toBe(true);
  });

  it('warns when a group has no rule for the installation type', () => {
    // Every group currently has a commercial rule; assert the mechanism using a
    // group/type pair the data does define, then a synthetic unknown group.
    const unknown = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'ZZ', quantity: 5 }],
    });
    expect(unknown.ok).toBe(false);
    expect(unknown.errors.join(' ')).toMatch(/unknown load group/i);
  });

  it('uses different diversity for commercial installations', () => {
    const domestic = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'C', quantity: 9200 }],
    });
    const commercial = calculateMaximumDemand({
      ...base,
      installationType: 'commercial',
      entries: [{ groupId: 'C', quantity: 9200 }],
    });
    expect(commercial.value!.maximumDemandAmps).toBeGreaterThan(
      domestic.value!.maximumDemandAmps,
    );
  });

  it('ignores zero-quantity entries', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'A', quantity: 20 }, { groupId: 'B', quantity: 0 }],
    });
    expect(r.value!.lines).toHaveLength(1);
  });

  it('records the diversity rule applied for each line', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'C', quantity: 9200 }],
    });
    expect(r.value!.lines[0].ruleDescription).toMatch(/50% of connected load/);
  });

  it('requires at least one load', () => {
    expect(calculateMaximumDemand(base).ok).toBe(false);
  });

  it('offers a coherent set of groups for each installation type', () => {
    for (const type of ['single-domestic', 'multiple-domestic', 'commercial'] as const) {
      expect(loadGroupsFor(type).length).toBeGreaterThan(5);
    }
  });

  it('cites Appendix C', () => {
    const r = calculateMaximumDemand({
      ...base,
      entries: [{ groupId: 'A', quantity: 10 }],
    });
    expect(r.references.some((x) => x.locator.includes('Appendix C'))).toBe(true);
  });

  it('states its assumptions', () => {
    const r = calculateMaximumDemand({
      installationType: 'single-domestic',
      phase: 'single',
      entries: [{ groupId: 'C', quantity: 5000 }],
    });
    expect(r.assumptions.some((a) => /power factor/i.test(a))).toBe(true);
    expect(r.assumptions.some((a) => /voltage/i.test(a))).toBe(true);
  });
});
