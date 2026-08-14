import {
  REFERENCE_ENTRIES,
  entriesInCategory,
  entryByLocator,
  entryById,
  referenceCategories,
  searchReference,
} from './asnzs3000';

describe('AS/NZS 3000 reference search', () => {
  // The exact search terms listed in the brief.
  it.each([
    'socket outlet height',
    'bathroom zones',
    'RCD',
    'voltage drop',
    'minimum cable size',
    'switchboard',
    'earthing',
    'IP rating',
    'consumer mains',
  ])('finds a relevant result for "%s"', (query) => {
    const hits = searchReference(query);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].score).toBeGreaterThan(0);
  });

  it('ranks the obviously right entry first for each brief query', () => {
    const expectations: Array<[string, string]> = [
      ['socket outlet height', 'socket-height'],
      ['bathroom zones', 'socket-wet-area'],
      ['voltage drop', 'voltage-drop'],
      ['minimum cable size', 'min-cable-size'],
      ['switchboard', 'switchboards'],
      ['ip rating', 'ip-rating'],
      ['consumer mains', 'consumer-mains'],
      ['maximum demand', 'max-demand'],
    ];
    for (const [query, expectedId] of expectations) {
      const hits = searchReference(query);
      expect(hits[0]?.entry.id).toBe(expectedId);
    }
  });

  it('finds entries by clause number', () => {
    expect(searchReference('3.6.2')[0].entry.id).toBe('voltage-drop');
    expect(searchReference('Clause 5.7')[0].entry.id).toBe('fault-loop');
    expect(searchReference('Table 5.1')[0].entry.id).toBe('earth-size-table');
  });

  it('is case and punctuation insensitive', () => {
    const a = searchReference('RCD');
    const b = searchReference('rcd');
    const c = searchReference('  r.c.d  ');
    expect(a[0].entry.id).toBe(b[0].entry.id);
    expect(c.length).toBeGreaterThan(0);
  });

  it('matches on colloquial terms an electrician would actually type', () => {
    expect(searchReference('safety switch').length).toBeGreaterThan(0);
    expect(searchReference('gpo').length).toBeGreaterThan(0);
    expect(searchReference('megger').length).toBeGreaterThan(0);
    expect(searchReference('men link').length).toBeGreaterThan(0);
    expect(searchReference('ev charger').length).toBeGreaterThan(0);
  });

  it('returns nothing for an empty or trivial query', () => {
    expect(searchReference('')).toHaveLength(0);
    expect(searchReference('   ')).toHaveLength(0);
    expect(searchReference('a')).toHaveLength(0);
  });

  it('returns nothing for a query with no relation to the index', () => {
    expect(searchReference('zzzzqqqq')).toHaveLength(0);
  });

  it('respects the result limit', () => {
    expect(searchReference('cable', 3).length).toBeLessThanOrEqual(3);
  });

  it('returns results sorted by descending score', () => {
    const hits = searchReference('earth');
    for (let i = 1; i < hits.length; i++) {
      expect(hits[i].score).toBeLessThanOrEqual(hits[i - 1].score);
    }
  });
});

describe('reference index integrity', () => {
  it('has unique ids and locators', () => {
    const ids = REFERENCE_ENTRIES.map((e) => e.id);
    const locators = REFERENCE_ENTRIES.map((e) => e.locator);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(locators).size).toBe(locators.length);
  });

  it('gives every entry a title, summary, category and keywords', () => {
    for (const e of REFERENCE_ENTRIES) {
      expect(e.title.length).toBeGreaterThan(5);
      expect(e.summary.length).toBeGreaterThan(80);
      expect(e.category.length).toBeGreaterThan(0);
      expect(e.keywords.length).toBeGreaterThanOrEqual(3);
      expect(e.standard.designation).toBe('AS/NZS 3000');
    }
  });

  /**
   * Copyright guard. The summaries must be original explanatory writing, not
   * transcribed clause text. A licensed build populates `licensedText`; until
   * then it must be absent everywhere.
   */
  it('ships no reproduced Standard text', () => {
    for (const e of REFERENCE_ENTRIES) {
      expect(e.licensedText).toBeUndefined();
    }
  });

  it('resolves every seeAlso cross-reference to a real entry', () => {
    for (const e of REFERENCE_ENTRIES) {
      for (const locator of e.seeAlso ?? []) {
        expect(entryByLocator(locator)).toBeDefined();
      }
    }
  });

  it('has no entry cross-referencing itself', () => {
    for (const e of REFERENCE_ENTRIES) {
      expect(e.seeAlso ?? []).not.toContain(e.locator);
    }
  });

  it('flags numeric values that need verifying against the Standard', () => {
    const withNumbers = REFERENCE_ENTRIES.filter((e) => e.numericValues?.length);
    expect(withNumbers.length).toBeGreaterThan(0);
    for (const e of withNumbers) {
      for (const v of e.numericValues!) {
        expect(v.label.length).toBeGreaterThan(0);
        expect(v.value.length).toBeGreaterThan(0);
        expect(typeof v.verify).toBe('boolean');
      }
    }
  });

  it('lists every category and can browse each one', () => {
    const categories = referenceCategories();
    expect(categories.length).toBeGreaterThan(5);
    for (const c of categories) {
      expect(entriesInCategory(c).length).toBeGreaterThan(0);
    }
    // Every entry is reachable by browsing.
    const reachable = categories.flatMap((c) => entriesInCategory(c));
    expect(reachable).toHaveLength(REFERENCE_ENTRIES.length);
  });

  it('looks entries up by id and locator', () => {
    expect(entryById('voltage-drop')?.locator).toBe('Clause 3.6.2');
    expect(entryByLocator('Clause 3.6.2')?.id).toBe('voltage-drop');
    expect(entryById('nope')).toBeUndefined();
  });
});
