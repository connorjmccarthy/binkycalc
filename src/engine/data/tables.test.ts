/**
 * Table integrity tests.
 *
 * These do NOT assert that the bundled numbers match the Standard — they
 * cannot, because the tables are placeholders until transcription. What they
 * assert is that the tables are internally coherent: monotonic where physics
 * requires it, complete across every combination the UI can request, and
 * dimensionally sane.
 *
 * That matters twice over. It catches transcription errors now, and it will
 * catch them again when the placeholder values are replaced with the licensed
 * figures — a fat-fingered digit in the real AS/NZS 3008.1.1 data will break
 * one of these tests.
 */

import {
  RESISTANCE_20C,
  STANDARD_SIZES_MM2,
  hasSize,
  nextSizeUp,
  reactance,
  resistance20C,
  resistanceAt,
  sizesFor,
} from './conductors';
import {
  INSTALLATION_METHODS,
  baseCcc,
  getInstallationMethod,
} from './installation';
import {
  ambientFactor,
  depthFactor,
  groupingFactor,
  soilResistivityFactor,
} from './derating';
import { ALL_DEVICE_RATINGS, minimumEarthSize, nextDeviceRating } from './protection';
import { cableDiameter, conduitSizes } from './conduit';
import { loadGroups } from './maxDemand';
import { ALL_DATASETS, datasetsNeedingVerification } from '../dataQuality';
import type { ConductorMaterial, InsulationType, LoadedConductors } from '../types';

const MATERIALS: ConductorMaterial[] = ['copper', 'aluminium'];
const INSULATIONS: InsulationType[] = ['V-75', 'V-90', 'X-90'];
const CORES: LoadedConductors[] = [2, 3, 4];

describe('conductor resistance', () => {
  it('falls monotonically as size increases', () => {
    for (const material of MATERIALS) {
      const sizes = sizesFor(material);
      for (let i = 1; i < sizes.length; i++) {
        expect(resistance20C(material, sizes[i])).toBeLessThan(
          resistance20C(material, sizes[i - 1]),
        );
      }
    }
  });

  it('is higher for aluminium than copper at the same size', () => {
    for (const size of sizesFor('aluminium')) {
      expect(resistance20C('aluminium', size)).toBeGreaterThan(
        resistance20C('copper', size),
      );
    }
  });

  it('is roughly inversely proportional to area', () => {
    // R × A should be within a modest band across the range: stranding and lay
    // effects mean it is not exactly constant, but it must not wander far.
    const products = sizesFor('copper').map((s) => resistance20C('copper', s) * s);
    const min = Math.min(...products);
    const max = Math.max(...products);
    expect(max / min).toBeLessThan(1.35);
  });

  it('rises with temperature at about the right rate', () => {
    // Copper: +0.393% per °C. 20 -> 75 °C is a factor of about 1.216.
    const r20 = resistance20C('copper', 2.5);
    const r75 = resistanceAt('copper', 2.5, 75);
    expect(r75 / r20).toBeCloseTo(1 + 0.00393 * 55, 6);
  });

  it('does not offer aluminium below 16 mm²', () => {
    expect(hasSize('aluminium', 2.5)).toBe(false);
    expect(hasSize('aluminium', 16)).toBe(true);
    expect(Math.min(...sizesFor('aluminium'))).toBe(16);
  });

  it('throws rather than guessing for an unknown size', () => {
    expect(() => resistance20C('copper', 3)).toThrow();
  });

  it('covers every standard size for copper', () => {
    for (const s of STANDARD_SIZES_MM2) {
      expect(hasSize('copper', s)).toBe(true);
    }
  });

  it('reports the next size up, and nothing beyond the largest', () => {
    expect(nextSizeUp('copper', 2.5)).toBe(4);
    expect(nextSizeUp('copper', 630)).toBeUndefined();
  });

  it('has a reactance for every size, in a physically plausible band', () => {
    for (const s of STANDARD_SIZES_MM2) {
      const x = reactance(s);
      expect(x).toBeGreaterThan(0.05);
      expect(x).toBeLessThan(0.2);
    }
  });
});

describe('current-carrying capacity tables', () => {
  it('has a value for every method, size, insulation and core count', () => {
    for (const method of INSTALLATION_METHODS) {
      for (const insulation of INSULATIONS) {
        for (const loadedConductors of CORES) {
          for (const size of sizesFor('copper')) {
            const v = baseCcc({
              material: 'copper', insulation, size, method: method.id, loadedConductors,
            });
            expect(v).toBeDefined();
            expect(v!).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('increases monotonically with conductor size', () => {
    for (const method of INSTALLATION_METHODS) {
      const sizes = sizesFor('copper');
      for (let i = 1; i < sizes.length; i++) {
        const prev = baseCcc({
          material: 'copper', insulation: 'V-75', size: sizes[i - 1],
          method: method.id, loadedConductors: 2,
        })!;
        const curr = baseCcc({
          material: 'copper', insulation: 'V-75', size: sizes[i],
          method: method.id, loadedConductors: 2,
        })!;
        expect(curr).toBeGreaterThan(prev);
      }
    }
  });

  it('rates a cable in free air above one in thermal insulation', () => {
    for (const size of sizesFor('copper')) {
      const q = { material: 'copper' as const, insulation: 'V-75' as const, size, loadedConductors: 2 as const };
      const spaced = baseCcc({ ...q, method: 'unenclosed-spaced' })!;
      const surface = baseCcc({ ...q, method: 'unenclosed-surface' })!;
      const conduit = baseCcc({ ...q, method: 'enclosed-conduit-air' })!;
      const wall = baseCcc({ ...q, method: 'enclosed-wall' })!;
      const partial = baseCcc({ ...q, method: 'partially-surrounded-insulation' })!;
      const full = baseCcc({ ...q, method: 'completely-surrounded-insulation' })!;

      expect(spaced).toBeGreaterThan(surface);
      expect(surface).toBeGreaterThan(conduit);
      expect(conduit).toBeGreaterThan(wall);
      expect(wall).toBeGreaterThan(partial);
      expect(partial).toBeGreaterThan(full);
    }
  });

  it('rates three loaded conductors below two', () => {
    for (const size of sizesFor('copper')) {
      const two = baseCcc({
        material: 'copper', insulation: 'V-75', size,
        method: 'unenclosed-surface', loadedConductors: 2,
      })!;
      const three = baseCcc({
        material: 'copper', insulation: 'V-75', size,
        method: 'unenclosed-surface', loadedConductors: 3,
      })!;
      expect(three).toBeLessThan(two);
    }
  });

  it('rates higher-temperature insulation above V-75', () => {
    for (const size of sizesFor('copper')) {
      const q = {
        material: 'copper' as const, size,
        method: 'unenclosed-surface' as const, loadedConductors: 2 as const,
      };
      expect(baseCcc({ ...q, insulation: 'X-90' })!).toBeGreaterThan(
        baseCcc({ ...q, insulation: 'V-90' })!,
      );
      expect(baseCcc({ ...q, insulation: 'V-90' })!).toBeGreaterThan(
        baseCcc({ ...q, insulation: 'V-75' })!,
      );
    }
  });

  it('rates aluminium below copper', () => {
    for (const size of sizesFor('aluminium')) {
      const q = {
        insulation: 'V-75' as const, size,
        method: 'unenclosed-surface' as const, loadedConductors: 2 as const,
      };
      expect(baseCcc({ ...q, material: 'aluminium' })!).toBeLessThan(
        baseCcc({ ...q, material: 'copper' })!,
      );
    }
  });

  it('returns undefined for aluminium below 16 mm² rather than a number', () => {
    expect(
      baseCcc({
        material: 'aluminium', insulation: 'V-75', size: 2.5,
        method: 'unenclosed-surface', loadedConductors: 2,
      }),
    ).toBeUndefined();
  });

  it('describes every installation method it offers', () => {
    for (const m of INSTALLATION_METHODS) {
      expect(m.name.length).toBeGreaterThan(0);
      expect(m.description.length).toBeGreaterThan(20);
      expect(getInstallationMethod(m.id)).toBe(m);
    }
  });

  it('uses a lower reference temperature for underground methods', () => {
    for (const m of INSTALLATION_METHODS) {
      expect(m.baseAmbientC).toBe(m.underground ? 25 : 30);
    }
  });
});

describe('derating factor tables', () => {
  it('gives unity at the base ambient', () => {
    for (const insulation of INSULATIONS) {
      expect(ambientFactor(insulation, 30, false).factor).toBeCloseTo(1, 6);
      expect(ambientFactor(insulation, 25, true).factor).toBeCloseTo(1, 6);
    }
  });

  it('falls monotonically as ambient rises', () => {
    for (const insulation of INSULATIONS) {
      let prev = Infinity;
      for (let t = 10; t <= 75; t += 5) {
        const f = ambientFactor(insulation, t, false).factor;
        expect(f).toBeLessThan(prev);
        expect(f).toBeGreaterThan(0);
        prev = f;
      }
    }
  });

  it('flags clamping outside the table', () => {
    expect(ambientFactor('V-75', 200, false).clamped).toBe(true);
    expect(ambientFactor('V-75', 40, false).clamped).toBe(false);
  });

  it('gives unity for a single circuit and falls as circuits are added', () => {
    for (const arrangement of ['enclosed', 'spaced', 'buried'] as const) {
      expect(groupingFactor(arrangement, 1).factor).toBe(1);
      let prev = 1;
      for (const n of [2, 3, 4, 6, 9, 12, 20]) {
        const f = groupingFactor(arrangement, n).factor;
        expect(f).toBeLessThanOrEqual(prev);
        expect(f).toBeGreaterThan(0);
        prev = f;
      }
    }
  });

  it('never returns a factor above 1 for grouping', () => {
    for (let n = 1; n <= 30; n++) {
      expect(groupingFactor('enclosed', n).factor).toBeLessThanOrEqual(1);
    }
  });

  it('gives unity at the reference burial depth and resistivity', () => {
    expect(depthFactor(0.5).factor).toBeCloseTo(1, 6);
    expect(soilResistivityFactor(1.2).factor).toBeCloseTo(1, 6);
  });

  it('derates deeper burial and poorer soil', () => {
    expect(depthFactor(2.0).factor).toBeLessThan(depthFactor(0.5).factor);
    expect(soilResistivityFactor(3.0).factor).toBeLessThan(
      soilResistivityFactor(1.2).factor,
    );
    expect(soilResistivityFactor(0.8).factor).toBeGreaterThan(1);
  });
});

describe('protective device data', () => {
  it('is sorted ascending with no duplicates', () => {
    for (let i = 1; i < ALL_DEVICE_RATINGS.length; i++) {
      expect(ALL_DEVICE_RATINGS[i]).toBeGreaterThan(ALL_DEVICE_RATINGS[i - 1]);
    }
  });

  it('returns the next rating at or above a current', () => {
    expect(nextDeviceRating(20)).toBe(20);
    expect(nextDeviceRating(20.1)).toBe(25);
    expect(nextDeviceRating(0.5)).toBe(6);
    expect(nextDeviceRating(99999)).toBeUndefined();
  });
});

describe('earthing conductor table', () => {
  it('never exceeds the active conductor size', () => {
    for (const size of sizesFor('copper')) {
      const earth = minimumEarthSize(size)!;
      expect(earth).toBeDefined();
      expect(earth).toBeLessThanOrEqual(size);
    }
  });

  it('increases monotonically with active size', () => {
    const sizes = sizesFor('copper');
    for (let i = 1; i < sizes.length; i++) {
      expect(minimumEarthSize(sizes[i])!).toBeGreaterThanOrEqual(
        minimumEarthSize(sizes[i - 1])!,
      );
    }
  });

  it('matches the active size for small conductors', () => {
    expect(minimumEarthSize(1.5)).toBe(1.5);
    expect(minimumEarthSize(2.5)).toBe(2.5);
  });
});

describe('conduit and cable dimension tables', () => {
  it('has conduit sizes sorted ascending with internal < nominal', () => {
    const sizes = conduitSizes();
    for (let i = 0; i < sizes.length; i++) {
      expect(sizes[i].internalDiameter).toBeLessThan(sizes[i].nominal);
      if (i > 0) expect(sizes[i].nominal).toBeGreaterThan(sizes[i - 1].nominal);
    }
  });

  it('has a single-conductor diameter for every copper size', () => {
    for (const size of sizesFor('copper')) {
      const od = cableDiameter(size, 'single');
      expect(od).toBeDefined();
      // The insulated conductor must be wider than the bare conductor.
      const bareDiameter = 2 * Math.sqrt(size / Math.PI);
      expect(od!).toBeGreaterThan(bareDiameter);
    }
  });

  it('increases diameter with conductor size', () => {
    const sizes = sizesFor('copper');
    for (let i = 1; i < sizes.length; i++) {
      expect(cableDiameter(sizes[i], 'single')!).toBeGreaterThan(
        cableDiameter(sizes[i - 1], 'single')!,
      );
    }
  });

  it('makes multicore cables larger than single conductors', () => {
    for (const size of [1.5, 2.5, 4, 6, 10, 16]) {
      expect(cableDiameter(size, 'flat2c')!).toBeGreaterThan(
        cableDiameter(size, 'single')!,
      );
      expect(cableDiameter(size, 'flat3c')!).toBeGreaterThan(
        cableDiameter(size, 'flat2c')!,
      );
    }
  });
});

describe('maximum demand rule table', () => {
  it('gives every group an id, name, unit and at least one rule', () => {
    for (const g of loadGroups()) {
      expect(g.id).toMatch(/^[A-Z][0-9]?$/);
      expect(g.name.length).toBeGreaterThan(0);
      expect(g.description.length).toBeGreaterThan(10);
      expect(['points', 'watts', 'amps']).toContain(g.unit);
      expect(Object.keys(g.rules).length).toBeGreaterThan(0);
    }
  });

  it('has unique group ids', () => {
    const ids = loadGroups().map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('only uses point-counted units with staircase or fixed rules', () => {
    for (const g of loadGroups()) {
      if (g.unit !== 'points') continue;
      for (const rule of Object.values(g.rules)) {
        expect(['staircase', 'fixed', 'percentage']).toContain(rule.kind);
      }
    }
  });

  it('keeps every percentage between 0 and 100', () => {
    for (const g of loadGroups()) {
      for (const rule of Object.values(g.rules)) {
        if (rule.kind === 'percentage' || rule.kind === 'largest-plus') {
          expect(rule.percent).toBeGreaterThan(0);
          expect(rule.percent).toBeLessThanOrEqual(100);
        }
      }
    }
  });
});

describe('data provenance', () => {
  it('declares provenance and a citation for every bundled dataset', () => {
    for (const d of ALL_DATASETS) {
      expect(d.id.length).toBeGreaterThan(0);
      expect(d.title.length).toBeGreaterThan(0);
      expect(d.provenance.length).toBeGreaterThan(30);
      expect(d.ref.standard.designation.length).toBeGreaterThan(0);
      expect(d.ref.locator.length).toBeGreaterThan(0);
    }
  });

  it('marks the IEC 60228 resistance data as verified', () => {
    expect(RESISTANCE_20C.status).toBe('verified');
  });

  /**
   * This test is the release gate. It currently documents that the bundled
   * Standards-derived tables are placeholders. When they are replaced with
   * transcribed licensed values and marked `verified`, this test will fail —
   * at which point invert it to `toHaveLength(0)`. Failing here is the signal
   * that the app is ready to be put in front of an electrician.
   */
  it('still has datasets awaiting verification against the Standards', () => {
    const pending = datasetsNeedingVerification();
    expect(pending.length).toBeGreaterThan(0);
    // Every pending dataset must say so in its provenance note.
    for (const d of pending) {
      expect(d.provenance.toLowerCase()).toMatch(
        /placeholder|not.*transcribed|typical|replace|confirm|not taken from/,
      );
    }
  });
});
