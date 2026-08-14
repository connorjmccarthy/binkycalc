/**
 * The data quality gate is what stops placeholder tables being presented as
 * design output. It is safety-relevant, so it is tested directly rather than
 * only through the calculators.
 */

import {
  ALL_DATASETS,
  allDataVerified,
  appDataBanner,
  bannerFor,
  datasetsNeedingVerification,
  describeStatus,
  overallDataStatus,
} from './dataQuality';
import { worstStatus } from './result';
import { selectCable } from './calc/cableSelection';
import { calculateVoltageDrop } from './calc/voltageDrop';
import * as engine from './index';

describe('worstStatus', () => {
  it('ranks verified as best and unverified as worst', () => {
    expect(worstStatus('verified', 'derived')).toBe('derived');
    expect(worstStatus('derived', 'illustrative')).toBe('illustrative');
    expect(worstStatus('illustrative', 'unverified')).toBe('unverified');
    expect(worstStatus('unverified', 'verified')).toBe('unverified');
  });

  it('returns verified for an empty list', () => {
    expect(worstStatus()).toBe('verified');
  });

  it('is order independent', () => {
    expect(worstStatus('unverified', 'verified', 'derived')).toBe(
      worstStatus('derived', 'verified', 'unverified'),
    );
  });
});

describe('banners', () => {
  it('shows nothing when data is verified', () => {
    expect(bannerFor('verified').severity).toBe('none');
  });

  it('cautions for derived and illustrative data', () => {
    expect(bannerFor('derived').severity).toBe('caution');
    expect(bannerFor('illustrative').severity).toBe('caution');
  });

  it('blocks for unverified data and says why', () => {
    const banner = bannerFor('unverified');
    expect(banner.severity).toBe('blocking');
    expect(banner.title).toMatch(/not for design/i);
    expect(banner.message).toMatch(/placeholder/i);
    // It must name the remedy, not just complain.
    expect(banner.message).toMatch(/data provenance/i);
  });

  it('describes every status', () => {
    for (const s of ['verified', 'derived', 'illustrative', 'unverified'] as const) {
      expect(describeStatus(s).length).toBeGreaterThan(10);
    }
  });

  it('reflects the current bundled data on the home screen', () => {
    expect(appDataBanner()).toEqual(bannerFor(overallDataStatus()));
  });
});

describe('the gate cannot be bypassed', () => {
  /**
   * The whole design rests on this: a calculator that reads an unverified table
   * must report it, so that ResultView renders the blocking banner. If someone
   * removes a `.touched()` call, this fails.
   */
  it('propagates unverified status from the cable tables to the result', () => {
    const r = selectCable({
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
    });
    expect(r.dataStatus).toBe('unverified');
    expect(bannerFor(r.dataStatus).severity).toBe('blocking');
  });

  it('reports only illustrative status for a calculation that avoids the CCC tables', () => {
    // Voltage drop uses IEC 60228 resistance (verified) plus reactance
    // (illustrative). It must NOT be marked unverified — over-warning trains
    // users to ignore the banner.
    const r = calculateVoltageDrop({
      current: 20,
      voltage: 230,
      phase: 'single',
      material: 'copper',
      size: 2.5,
      length: 30,
      lengthBasis: 'one-way',
    });
    expect(r.dataStatus).toBe('illustrative');
    expect(bannerFor(r.dataStatus).severity).toBe('caution');
  });

  it('agrees between the roll-up and the individual datasets', () => {
    expect(overallDataStatus()).toBe(worstStatus(...ALL_DATASETS.map((d) => d.status)));
    expect(allDataVerified()).toBe(datasetsNeedingVerification().length === 0);
  });

  it('lists every dataset the calculators can touch', () => {
    // A dataset that is not registered here would never surface a warning.
    const ids = ALL_DATASETS.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        'r20', 'x50', 'ccc-base', 'derate-ambient', 'derate-grouping',
        'derate-burial', 'max-demand-c1', 'earth-size', 'conduit-sizes', 'cable-od',
      ]),
    );
  });
});

describe('engine public surface', () => {
  it('exports the calculators and reference API without name collisions', () => {
    for (const name of [
      'calculateVoltageDrop',
      'selectCable',
      'calculateMaximumDemand',
      'calculateDerating',
      'calculateConduitFill',
      'calculateFaultLoop',
      'calculateShortCircuit',
      'solveOhmsLaw',
      'calculatePower',
      'parseCircuitRequest',
      'searchReference',
      'bannerFor',
      'DESIGN_AID_DISCLAIMER',
    ]) {
      expect(engine).toHaveProperty(name);
    }
  });

  it('exposes the disclaimer that every result must be shown with', () => {
    expect(engine.DESIGN_AID_DISCLAIMER).toMatch(/design aid only/i);
    expect(engine.DESIGN_AID_DISCLAIMER).toMatch(/Australian Standards/i);
  });
});
