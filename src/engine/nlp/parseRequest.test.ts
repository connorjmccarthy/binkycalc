import { parseCircuitRequest } from './parseRequest';

describe('Electrician Mode request parsing', () => {
  // The exact example from the brief.
  it('parses the brief\'s example request', () => {
    const r = parseCircuitRequest('32 A single-phase circuit, 35 m, TPS, clipped direct');

    expect(r.parsed.designCurrent).toBe(32);
    expect(r.parsed.phase).toBe('single');
    expect(r.parsed.voltage).toBe(230);
    expect(r.parsed.length).toBe(35);
    expect(r.parsed.insulation).toBe('V-75');
    expect(r.parsed.method).toBe('unenclosed-surface');
    expect(r.parsed.loadedConductors).toBe(2);
  });

  it('asks only for what it could not read', () => {
    const r = parseCircuitRequest('32 A single-phase circuit, 35 m, TPS, clipped direct');

    // Read from the text, so must NOT be asked for.
    expect(r.missing).not.toContain('designCurrent');
    expect(r.missing).not.toContain('phase');
    expect(r.missing).not.toContain('length');
    expect(r.missing).not.toContain('insulation');
    expect(r.missing).not.toContain('method');

    // Genuinely absent, so must be asked for.
    expect(r.missing).toContain('material');
    expect(r.missing).toContain('ambientC');
    expect(r.missing).toContain('circuitsInGroup');
    expect(r.missing).toContain('lengthBasis');
  });

  // Brief §14: do not guess.
  it('never invents a value it was not given', () => {
    const r = parseCircuitRequest('some circuit');
    expect(r.parsed.designCurrent).toBeUndefined();
    expect(r.parsed.length).toBeUndefined();
    expect(r.parsed.material).toBeUndefined();
    expect(r.parsed.ambientC).toBeUndefined();
  });

  it('does not ask for a length basis when there is no length', () => {
    const r = parseCircuitRequest('32 A single phase');
    expect(r.missing).toContain('length');
    expect(r.missing).not.toContain('lengthBasis');
  });

  describe('number and unit disambiguation', () => {
    it('does not read "6 mm2" as 6 metres', () => {
      const r = parseCircuitRequest('20 A, 6 mm2 cable, 40 m run');
      expect(r.parsed.length).toBe(40);
    });

    it('does not read "35 m" as 35 mm²', () => {
      const r = parseCircuitRequest('32 A, 35 m');
      expect(r.parsed.length).toBe(35);
    });

    it('reads amps in several spellings', () => {
      for (const text of ['32 A', '32A', '32 amp', '32 amps', '32 amperes']) {
        expect(parseCircuitRequest(text).parsed.designCurrent).toBe(32);
      }
    });

    it('reads metres in several spellings', () => {
      for (const text of ['35 m', '35m', '35 metres', '35 meters']) {
        expect(parseCircuitRequest(text).parsed.length).toBe(35);
      }
    });

    it('reads decimal values', () => {
      const r = parseCircuitRequest('12.5 A over 22.5 m');
      expect(r.parsed.designCurrent).toBe(12.5);
      expect(r.parsed.length).toBe(22.5);
    });
  });

  describe('phase', () => {
    it.each([
      ['three phase', 'three'],
      ['3 phase', 'three'],
      ['3-phase', 'three'],
      ['three-phase', 'three'],
      ['tpn', 'three'],
      ['single phase', 'single'],
      ['1 phase', 'single'],
      ['single-phase', 'single'],
    ])('reads "%s" as %s', (text, expected) => {
      expect(parseCircuitRequest(`32 A ${text} circuit`).parsed.phase).toBe(expected);
    });

    it('derives the nominal voltage from the phase', () => {
      expect(parseCircuitRequest('32 A three phase').parsed.voltage).toBe(400);
      expect(parseCircuitRequest('32 A single phase').parsed.voltage).toBe(230);
    });

    it('prefers an explicit voltage over the derived one', () => {
      expect(parseCircuitRequest('32 A single phase 240 V').parsed.voltage).toBe(240);
    });

    it('sets loaded conductors from the phase', () => {
      expect(parseCircuitRequest('32 A three phase').parsed.loadedConductors).toBe(3);
      expect(parseCircuitRequest('32 A single phase').parsed.loadedConductors).toBe(2);
    });
  });

  describe('installation method', () => {
    it.each([
      ['clipped direct', 'unenclosed-surface'],
      ['saddled to the wall surface', 'unenclosed-surface'],
      ['in conduit', 'enclosed-conduit-air'],
      ['on cable tray', 'unenclosed-spaced'],
      ['in free air', 'unenclosed-spaced'],
      ['buried direct', 'buried-direct'],
      ['in a stud wall', 'enclosed-wall'],
      ['completely surrounded by insulation', 'completely-surrounded-insulation'],
    ])('reads "%s"', (text, expected) => {
      expect(parseCircuitRequest(`32 A, ${text}`).parsed.method).toBe(expected);
    });
  });

  describe('insulation and material', () => {
    it.each([
      ['TPS', 'V-75'],
      ['PVC', 'V-75'],
      ['V-90', 'V-90'],
      ['XLPE', 'X-90'],
      ['X-90', 'X-90'],
    ])('reads insulation "%s"', (text, expected) => {
      expect(parseCircuitRequest(`32 A ${text}`).parsed.insulation).toBe(expected);
    });

    it.each([
      ['copper', 'copper'],
      ['Cu', 'copper'],
      ['aluminium', 'aluminium'],
      ['aluminum', 'aluminium'],
      ['Al', 'aluminium'],
    ])('reads material "%s"', (text, expected) => {
      expect(parseCircuitRequest(`32 A ${text}`).parsed.material).toBe(expected);
    });
  });

  describe('length basis', () => {
    it('reads an explicit one-way length', () => {
      const r = parseCircuitRequest('32 A, 35 m one-way');
      expect(r.parsed.lengthBasis).toBe('one-way');
      expect(r.missing).not.toContain('lengthBasis');
    });

    it('reads an explicit total circuit length', () => {
      const r = parseCircuitRequest('32 A, 70 m total circuit length');
      expect(r.parsed.lengthBasis).toBe('total-circuit');
    });

    it('asks when the basis is ambiguous', () => {
      expect(parseCircuitRequest('32 A, 35 m').missing).toContain('lengthBasis');
    });
  });

  describe('other fields', () => {
    it('reads ambient temperature', () => {
      expect(parseCircuitRequest('32 A at 45 degrees C').parsed.ambientC).toBe(45);
      expect(parseCircuitRequest('32 A, 50°C ambient').parsed.ambientC).toBe(50);
    });

    it('reads grouping', () => {
      expect(parseCircuitRequest('32 A, 4 circuits in a group').parsed.circuitsInGroup).toBe(4);
      expect(parseCircuitRequest('32 A, grouped with 3 others').parsed.circuitsInGroup).toBe(4);
    });

    it('reads power factor', () => {
      expect(parseCircuitRequest('32 A pf 0.85').parsed.powerFactor).toBe(0.85);
      expect(parseCircuitRequest('32 A power factor of 0.8').parsed.powerFactor).toBe(0.8);
    });

    it('reads power in kW as an alternative to current', () => {
      expect(parseCircuitRequest('7.4 kW EV charger').parsed.powerW).toBe(7400);
      expect(parseCircuitRequest('2400 W heater').parsed.powerW).toBe(2400);
    });
  });

  it('reports what it understood, for confirmation', () => {
    const r = parseCircuitRequest('32 A single phase, 35 m, TPS, clipped direct');
    expect(r.understood.length).toBeGreaterThanOrEqual(5);
    expect(r.understood.join(' ')).toMatch(/32 A/);
    expect(r.understood.join(' ')).toMatch(/35 m/);
  });

  it('handles a realistic full sentence', () => {
    const r = parseCircuitRequest(
      'I need a 63 A three phase submain, 85 metres one-way, XLPE copper, ' +
        'buried direct, 25 degrees C, 2 circuits in a group',
    );
    expect(r.parsed.designCurrent).toBe(63);
    expect(r.parsed.phase).toBe('three');
    expect(r.parsed.length).toBe(85);
    expect(r.parsed.lengthBasis).toBe('one-way');
    expect(r.parsed.insulation).toBe('X-90');
    expect(r.parsed.material).toBe('copper');
    expect(r.parsed.method).toBe('buried-direct');
    expect(r.parsed.ambientC).toBe(25);
    expect(r.parsed.circuitsInGroup).toBe(2);
    expect(r.missing).toHaveLength(0);
  });

  it('is case insensitive', () => {
    const lower = parseCircuitRequest('32 a single phase, 35 m, tps, clipped direct');
    const upper = parseCircuitRequest('32 A SINGLE PHASE, 35 M, TPS, CLIPPED DIRECT');
    expect(upper.parsed).toEqual(lower.parsed);
  });

  it('returns everything missing for empty input', () => {
    const r = parseCircuitRequest('');
    expect(r.missing.length).toBeGreaterThanOrEqual(8);
  });
});
