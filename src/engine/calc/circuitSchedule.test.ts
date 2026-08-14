import { checkCircuit, checkSchedule, type CircuitCheckInput } from './circuitSchedule';

const lights: CircuitCheckInput = {
  name: 'Lights',
  loadAmps: 8,
  phase: 'single',
  voltage: 230,
  cableSizeMm2: 1.5,
  material: 'copper',
  insulation: 'V-75',
  method: 'enclosed-wall',
  lengthM: 25,
  lengthBasis: 'one-way',
  ambientC: 30,
  circuitsInGroup: 1,
  breakerAmps: 10,
  rcdMa: 30,
  earthSizeMm2: 1.5,
};

describe('circuit schedule checking', () => {
  it('passes a sensible lighting circuit', () => {
    const r = checkCircuit(lights);
    expect(r.ok).toBe(true);
    expect(r.value!.overallPass).toBe(true);
    expect(r.value!.capacityPass).toBe(true);
    expect(r.value!.voltDropPass).toBe(true);
  });

  // The brief's own worked example table.
  it('checks the brief\'s example schedule', () => {
    const schedule: CircuitCheckInput[] = [
      lights,
      {
        ...lights, name: 'GPOs', loadAmps: 18, cableSizeMm2: 2.5,
        lengthM: 30, breakerAmps: 20, earthSizeMm2: 2.5,
      },
      {
        ...lights, name: 'Oven', loadAmps: 24, cableSizeMm2: 6,
        lengthM: 18, breakerAmps: 32, earthSizeMm2: 2.5,
      },
    ];
    const summary = checkSchedule(schedule);
    expect(summary.total).toBe(3);
    expect(summary.results.every((r) => r.ok)).toBe(true);
  });

  it('flags a breaker smaller than the load', () => {
    const r = checkCircuit({ ...lights, loadAmps: 15, breakerAmps: 10 });
    expect(r.value!.coordinationPass).toBe(false);
    expect(r.value!.overallPass).toBe(false);
    expect(r.warnings.some((w) => w.code === 'BREAKER_UNDERSIZED')).toBe(true);
  });

  it('flags a cable that cannot carry the breaker rating', () => {
    const r = checkCircuit({
      ...lights, loadAmps: 30, cableSizeMm2: 1.5, breakerAmps: 32,
    });
    expect(r.value!.capacityPass).toBe(false);
    expect(r.warnings.some((w) => w.code === 'CABLE_CAPACITY')).toBe(true);
  });

  it('flags excessive voltage drop', () => {
    const r = checkCircuit({ ...lights, lengthM: 200 });
    expect(r.value!.voltDropPass).toBe(false);
    expect(r.warnings.some((w) => w.code === 'VOLTAGE_DROP')).toBe(true);
  });

  it('flags an undersized earth', () => {
    const r = checkCircuit({ ...lights, cableSizeMm2: 16, earthSizeMm2: 1.5, breakerAmps: 10 });
    expect(r.value!.earthPass).toBe(false);
    expect(r.warnings.some((w) => w.code === 'EARTH_UNDERSIZED')).toBe(true);
  });

  it('warns when no RCD is recorded', () => {
    const r = checkCircuit({ ...lights, rcdMa: null });
    expect(r.warnings.some((w) => w.code === 'NO_RCD')).toBe(true);
    // A missing RCD is a warning to check, not an automatic hard failure.
    expect(r.value!.overallPass).toBe(true);
  });

  it('suggests the next suitable size when a circuit fails', () => {
    const r = checkCircuit({
      ...lights, loadAmps: 30, cableSizeMm2: 1.5, breakerAmps: 32,
    });
    expect(r.value!.suggestedSizeMm2).toBeGreaterThan(1.5);

    // The suggestion must actually pass when checked.
    const fixed = checkCircuit({
      ...lights, loadAmps: 30, cableSizeMm2: r.value!.suggestedSizeMm2!, breakerAmps: 32,
      earthSizeMm2: 16,
    });
    expect(fixed.value!.capacityPass).toBe(true);
    expect(fixed.value!.voltDropPass).toBe(true);
  });

  it('says so when no larger cable fixes the problem', () => {
    const r = checkCircuit({ ...lights, lengthM: 100000, breakerAmps: 10 });
    expect(r.value!.suggestedSizeMm2).toBeUndefined();
    expect(r.warnings.some((w) => w.code === 'NO_FIX_BY_SIZE')).toBe(true);
  });

  it('accounts for grouping and ambient when checking capacity', () => {
    // Clipped direct rather than enclosed in a wall, so the circuit starts out
    // with enough capacity for the breaker and the derating is what takes it away.
    const gpo: CircuitCheckInput = {
      ...lights, name: 'GPOs', method: 'unenclosed-surface',
      loadAmps: 18, cableSizeMm2: 2.5, breakerAmps: 20, earthSizeMm2: 2.5,
    };
    const easy = checkCircuit(gpo);
    const harsh = checkCircuit({ ...gpo, ambientC: 55, circuitsInGroup: 6 });

    expect(easy.value!.capacityPass).toBe(true);
    expect(harsh.value!.deratedCapacity).toBeLessThan(easy.value!.deratedCapacity);
    expect(harsh.value!.capacityPass).toBe(false);
  });

  it('rates the same cable lower enclosed in a wall than clipped direct', () => {
    const clipped = checkCircuit({ ...lights, method: 'unenclosed-surface' });
    const inWall = checkCircuit({ ...lights, method: 'enclosed-wall' });
    expect(inWall.value!.deratedCapacity).toBeLessThan(clipped.value!.deratedCapacity);
  });

  it('counts passing and failing rows across a schedule', () => {
    const summary = checkSchedule([
      lights,
      { ...lights, name: 'Bad', lengthM: 300 },
    ]);
    expect(summary.passing).toBe(1);
    expect(summary.failing).toBe(1);
  });

  it('rejects a non-standard cable size rather than guessing', () => {
    const r = checkCircuit({ ...lights, cableSizeMm2: 3 });
    expect(r.ok).toBe(false);
  });

  it('shows its working', () => {
    const r = checkCircuit(lights);
    expect(r.steps.some((s) => s.label === 'Derated capacity (Iz)')).toBe(true);
    expect(r.steps.some((s) => s.label === 'Voltage drop')).toBe(true);
    expect(r.steps.some((s) => s.label === 'Overall')).toBe(true);
  });
});
