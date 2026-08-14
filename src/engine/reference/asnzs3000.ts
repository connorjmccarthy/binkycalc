/**
 * Offline searchable AS/NZS 3000 reference index (brief §5).
 *
 * ---------------------------------------------------------------------------
 * COPYRIGHT POSITION — IMPORTANT
 * ---------------------------------------------------------------------------
 * AS/NZS 3000 is copyright Standards Australia / Standards New Zealand.
 * Reproducing its text without a licence is infringement.
 *
 * This file therefore contains NO text from the Standard. Each entry is:
 *   - the clause or table NUMBER (a factual reference, not protected expression)
 *   - a TITLE, kept short and factual
 *   - a plain-English SUMMARY written independently for this app
 *   - SEARCH KEYWORDS
 *   - CROSS-REFERENCES to related clauses
 *
 * The summaries are original explanatory writing, deliberately paraphrased.
 * They are navigation aids: they tell an electrician WHERE to look, not what
 * the Standard says verbatim.
 *
 * `numericValues` carries figures that are widely published outside the
 * Standard (in regulator guidance, training material and manufacturer
 * literature). Each is flagged `verify: true` so the UI prompts the user to
 * confirm against their own copy.
 *
 * A future licensed build can populate `licensedText` from a purchased data
 * feed without any change to the search or UI code.
 * ---------------------------------------------------------------------------
 */

import type { StandardId } from '../types';
import { AS_NZS_3000_2018 } from '../standards';

export type ReferenceKind = 'clause' | 'table' | 'appendix' | 'figure';

export interface ReferenceEntry {
  id: string;
  standard: StandardId;
  kind: ReferenceKind;
  /** e.g. "4.18.3" or "Table 5.1". */
  locator: string;
  title: string;
  /** Original plain-English explanation written for this app. */
  summary: string;
  /** Terms an electrician might actually type. */
  keywords: string[];
  /** Locators of related entries. */
  seeAlso?: string[];
  /** Topic grouping for browsing. */
  category: string;
  /**
   * Commonly published figures associated with the clause. Always shown with a
   * "verify against your copy" prompt.
   */
  numericValues?: Array<{ label: string; value: string; verify: boolean }>;
  /** Populated only in a licensed build. */
  licensedText?: string;
}

const S = AS_NZS_3000_2018;

export const REFERENCE_ENTRIES: ReferenceEntry[] = [
  // -- Socket outlets ------------------------------------------------------
  {
    id: 'socket-height',
    standard: S,
    kind: 'clause',
    locator: 'Clause 4.4',
    title: 'Socket outlets — installation and mounting',
    category: 'Socket outlets',
    summary:
      'Covers where socket outlets may be installed and how they must be mounted. ' +
      'The Standard does not set a single universal mounting height for general ' +
      'socket outlets; height requirements arise from specific situations — ' +
      'outlets near the floor in wet areas, outlets serving specific appliances, ' +
      'and accessibility requirements from the National Construction Code rather ' +
      'than from AS/NZS 3000 itself. Check the NCC and any client specification ' +
      'as well as this clause.',
    keywords: [
      'socket outlet height', 'gpo height', 'power point height', 'mounting height',
      'socket outlet', 'gpo', 'power point', 'outlet installation',
    ],
    seeAlso: ['Clause 6.2'],
  },
  {
    id: 'socket-wet-area',
    standard: S,
    kind: 'clause',
    locator: 'Clause 6.2',
    title: 'Electrical equipment in bathrooms and other wet areas',
    category: 'Bathrooms and wet areas',
    summary:
      'Defines the classified zones around baths, showers and basins, and which ' +
      'equipment may be installed in each zone. Zones are measured from the fixture ' +
      'in three dimensions, so a wall on the far side of a shower screen can still ' +
      'fall inside a zone. Equipment IP rating requirements, socket outlet ' +
      'restrictions and switch placement all follow from which zone the position ' +
      'falls in. Read this clause together with the zone figures — the figures do ' +
      'most of the work.',
    keywords: [
      'bathroom zones', 'bathroom', 'shower', 'bath', 'wet area', 'zone 0',
      'zone 1', 'zone 2', 'ensuite', 'basin', 'spa', 'water',
    ],
    seeAlso: ['Clause 6.3', 'Clause 4.4', 'Clause 2.6'],
  },
  {
    id: 'swimming-pools',
    standard: S,
    kind: 'clause',
    locator: 'Clause 6.3',
    title: 'Swimming pools, spa pools and fountains',
    category: 'Bathrooms and wet areas',
    summary:
      'Zone classification and equipment restrictions around pools, spas and water ' +
      'features, including equipotential bonding of conductive parts in and around ' +
      'the pool structure. Applies to fixed spa baths as well as outdoor pools.',
    keywords: ['pool', 'swimming pool', 'spa', 'fountain', 'pool bonding', 'equipotential'],
    seeAlso: ['Clause 6.2', 'Clause 5.6'],
  },

  // -- RCDs ----------------------------------------------------------------
  {
    id: 'rcd-requirements',
    standard: S,
    kind: 'clause',
    locator: 'Clause 2.6',
    title: 'Additional protection by residual current devices',
    category: 'RCDs',
    summary:
      'Sets out which final subcircuits require RCD protection and at what rated ' +
      'residual current. In domestic installations the coverage is broad: lighting ' +
      'and socket outlet circuits generally require RCD protection, with specific ' +
      'requirements for other circuit types. The clause also limits how many final ' +
      'subcircuits may be grouped behind one RCD, so that a single fault does not ' +
      'remove supply from the whole installation.',
    keywords: [
      'rcd', 'residual current device', 'safety switch', 'earth leakage',
      '30ma', 'rcbo', 'additional protection', 'trip',
    ],
    seeAlso: ['Clause 2.6.3', 'Clause 5.7', 'Clause 6.2'],
    numericValues: [
      { label: 'Typical rated residual current, final subcircuits', value: '30 mA', verify: true },
      { label: 'Common maximum final subcircuits per RCD', value: '3', verify: true },
    ],
  },
  {
    id: 'rcd-types',
    standard: S,
    kind: 'clause',
    locator: 'Clause 2.6.3',
    title: 'Selection of RCD type',
    category: 'RCDs',
    summary:
      'Which RCD type (AC, A, F or B) suits which load. Type AC responds only to ' +
      'sinusoidal AC residual current and is inadequate where electronic loads can ' +
      'produce pulsating or smooth DC residual current. Type A is the general ' +
      'purpose choice for final subcircuits. EV charging equipment and some PV ' +
      'installations need Type B, or Type A plus a DC residual current detecting ' +
      'device built into the equipment.',
    keywords: ['rcd type', 'type a rcd', 'type b rcd', 'type ac', 'type f', 'dc residual'],
    seeAlso: ['Clause 2.6', 'Clause 7.9'],
  },

  // -- Voltage drop --------------------------------------------------------
  {
    id: 'voltage-drop',
    standard: S,
    kind: 'clause',
    locator: 'Clause 3.6.2',
    title: 'Voltage drop',
    category: 'Cables and wiring',
    summary:
      'Limits the total voltage drop from the point of supply to any point in the ' +
      'installation, so that equipment receives a voltage within its operating ' +
      'range. The limit applies to the WHOLE path — consumer mains plus submains ' +
      'plus final subcircuit — not to each section separately. Splitting the ' +
      'allowance between sections (for example 1% mains, 1.5% submains, 2.5% final) ' +
      'is common design practice rather than a requirement of the clause.',
    keywords: [
      'voltage drop', 'volt drop', 'vd', '5%', 'cable length', 'volts lost',
      'voltage at load',
    ],
    seeAlso: ['Clause 2.5.3'],
    numericValues: [
      {
        label: 'Maximum voltage drop, point of supply to any point',
        value: '5% of nominal supply voltage',
        verify: true,
      },
    ],
  },

  // -- Cable selection -----------------------------------------------------
  {
    id: 'min-cable-size',
    standard: S,
    kind: 'clause',
    locator: 'Clause 3.4',
    title: 'Minimum conductor size',
    category: 'Cables and wiring',
    summary:
      'Sets the smallest conductor size permitted for various applications, ' +
      'independent of the current the circuit will carry. Minimum sizes exist for ' +
      'mechanical strength, not just for current capacity, so a lightly loaded ' +
      'circuit still cannot use an arbitrarily small conductor.',
    keywords: [
      'minimum cable size', 'smallest cable', 'minimum conductor', 'cable size',
      '1.5mm', '2.5mm', 'conductor size',
    ],
    seeAlso: ['Clause 3.6.2', 'Clause 2.5.3'],
    numericValues: [
      { label: 'Typical minimum for lighting final subcircuits', value: '1.0–1.5 mm²', verify: true },
      { label: 'Typical minimum for socket outlet final subcircuits', value: '2.5 mm²', verify: true },
    ],
  },
  {
    id: 'coordination',
    standard: S,
    kind: 'clause',
    locator: 'Clause 2.5.3',
    title: 'Coordination between conductors and protective devices',
    category: 'Protection',
    summary:
      'The overload protection rule: the design current must not exceed the ' +
      'protective device rating, and the device rating must not exceed the ' +
      'current-carrying capacity of the conductor it protects — Ib ≤ In ≤ Iz. ' +
      'The conductor capacity Iz is the value AFTER all rating factors have been ' +
      'applied, which is why a cable that is nominally adequate can fail once ' +
      'grouping and ambient temperature are taken into account.',
    keywords: [
      'coordination', 'ib in iz', 'overload protection', 'breaker size',
      'circuit breaker', 'protection', 'cable protection',
    ],
    seeAlso: ['Clause 2.5.4', 'Clause 3.6.2'],
  },
  {
    id: 'cable-support',
    standard: S,
    kind: 'clause',
    locator: 'Clause 3.9',
    title: 'Support and fixing of wiring systems',
    category: 'Cables and wiring',
    summary:
      'How cables must be supported, at what spacing, and protection against ' +
      'mechanical damage where cables pass through or near structural members. ' +
      'Includes requirements for cables in ceiling spaces and under floors.',
    keywords: ['cable support', 'saddle', 'clip spacing', 'fixing', 'cable clips', 'cable tray'],
    seeAlso: ['Clause 3.10'],
  },
  {
    id: 'enclosures',
    standard: S,
    kind: 'clause',
    locator: 'Clause 3.10',
    title: 'Wiring enclosures',
    category: 'Cables and wiring',
    summary:
      'Requirements for conduit, duct and trunking, including the space factor — ' +
      'the proportion of the enclosure cross-section the cables may occupy. The ' +
      'purpose is that cables can be drawn in and withdrawn without damage, so ' +
      'runs with more bends need more free space.',
    keywords: ['conduit', 'conduit fill', 'space factor', 'trunking', 'duct', 'enclosure', 'cable capacity'],
    seeAlso: ['Clause 3.9'],
    numericValues: [
      { label: 'Common design space factor, straight run', value: '40%', verify: true },
    ],
  },

  // -- Earthing ------------------------------------------------------------
  {
    id: 'earthing-general',
    standard: S,
    kind: 'clause',
    locator: 'Section 5',
    title: 'Earthing arrangements and earthing conductors',
    category: 'Earthing',
    summary:
      'The whole earthing section: the MEN system, main earthing conductor, ' +
      'protective earthing conductors, equipotential bonding and earth electrodes. ' +
      'The purpose of earthing is to provide a low impedance path so that a fault ' +
      'causes the protective device to operate quickly, not merely to "drain ' +
      'electricity away".',
    keywords: ['earthing', 'earth', 'men', 'bonding', 'earth stake', 'earth electrode', 'protective earth'],
    seeAlso: ['Table 5.1', 'Clause 5.7', 'Clause 5.6'],
  },
  {
    id: 'earth-size-table',
    standard: S,
    kind: 'table',
    locator: 'Table 5.1',
    title: 'Minimum size of earthing conductors',
    category: 'Earthing',
    summary:
      'Relates the minimum protective earthing conductor size to the size of the ' +
      'associated active conductors. This is a minimum for mechanical and thermal ' +
      'reasons; an earth fault loop impedance calculation may require a larger ' +
      'earth conductor than the table alone.',
    keywords: ['earth size', 'earth conductor size', 'earthing conductor', 'table 5.1', 'cpc size'],
    seeAlso: ['Clause 5.7', 'Section 5'],
  },
  {
    id: 'men-connection',
    standard: S,
    kind: 'clause',
    locator: 'Clause 5.5',
    title: 'MEN connection',
    category: 'Earthing',
    summary:
      'The multiple earthed neutral link between the neutral bar and the earth bar ' +
      'at the main switchboard, and where it must and must not be made. Only one ' +
      'MEN connection is permitted per installation; additional links downstream ' +
      'create parallel neutral paths through earthing conductors.',
    keywords: ['men', 'men link', 'neutral earth link', 'main earth', 'neutral bar'],
    seeAlso: ['Section 5', 'Clause 5.6'],
  },
  {
    id: 'fault-loop',
    standard: S,
    kind: 'clause',
    locator: 'Clause 5.7',
    title: 'Earth fault loop impedance',
    category: 'Earthing',
    summary:
      'Requires that the earth fault loop impedance be low enough for the ' +
      'protective device to disconnect supply within the required time. Long runs ' +
      'and small earth conductors raise the loop impedance and can push the ' +
      'disconnection time beyond the limit even when the cable is adequately sized ' +
      'for load current.',
    keywords: [
      'fault loop', 'earth fault loop impedance', 'zs', 'ze', 'disconnection time',
      'ads', 'automatic disconnection', 'loop impedance',
    ],
    seeAlso: ['Table 5.1', 'Clause 2.5.4', 'Clause 8.3'],
  },

  {
    id: 'fault-protection',
    standard: S,
    kind: 'clause',
    locator: 'Clause 2.5.4',
    title: 'Fault current protection',
    category: 'Protection',
    summary:
      'Requires protective devices to interrupt fault current before conductors ' +
      'reach their limiting temperature, and to have a breaking capacity at least ' +
      'equal to the prospective fault current at their point of installation. A ' +
      'device that cannot safely break the available fault current is a hazard ' +
      'regardless of how well it is coordinated for overload.',
    keywords: [
      'fault current', 'short circuit', 'breaking capacity', 'kA rating',
      'prospective fault current', 'psc', 'let through energy',
    ],
    seeAlso: ['Clause 2.5.3', 'Clause 5.7'],
  },
  {
    id: 'equipotential-bonding',
    standard: S,
    kind: 'clause',
    locator: 'Clause 5.6',
    title: 'Equipotential bonding',
    category: 'Earthing',
    summary:
      'Bonding of conductive parts so that dangerous voltage differences cannot ' +
      'appear between simultaneously accessible surfaces during a fault. Covers ' +
      'metallic water and gas pipework, structural steel, and bonding in wet ' +
      'areas and around pools.',
    keywords: [
      'bonding', 'equipotential bonding', 'water pipe bond', 'gas pipe',
      'structural steel', 'supplementary bonding',
    ],
    seeAlso: ['Section 5', 'Clause 6.3'],
  },

  // -- Switchboards --------------------------------------------------------
  {
    id: 'switchboards',
    standard: S,
    kind: 'clause',
    locator: 'Clause 2.9',
    title: 'Switchboards',
    category: 'Switchboards',
    summary:
      'Construction, location, access and identification requirements for ' +
      'switchboards, including the working space that must be kept clear in front ' +
      'of a board, protection against the spread of fire, and the requirement that ' +
      'circuits be legibly and durably identified.',
    keywords: [
      'switchboard', 'main switchboard', 'distribution board', 'db', 'meter box',
      'working space', 'circuit identification', 'labelling',
    ],
    seeAlso: ['Clause 2.3'],
  },
  {
    id: 'main-switch',
    standard: S,
    kind: 'clause',
    locator: 'Clause 2.3',
    title: 'Main switches and isolation',
    category: 'Switchboards',
    summary:
      'Requirements for main switches, isolation and switching for mechanical ' +
      'maintenance — how many main switches an installation may have, what they ' +
      'must disconnect, and how they must be identified.',
    keywords: ['main switch', 'isolation', 'isolator', 'switching', 'disconnection'],
    seeAlso: ['Clause 2.9'],
  },

  // -- Consumer mains ------------------------------------------------------
  {
    id: 'consumer-mains',
    standard: S,
    kind: 'clause',
    locator: 'Clause 3.5',
    title: 'Consumer mains and submains',
    category: 'Consumer mains',
    summary:
      'Requirements for the cables between the point of supply and the main ' +
      'switchboard, and between switchboards. Consumer mains must be sized on the ' +
      'calculated maximum demand and must satisfy the voltage drop limit over the ' +
      'whole path to the furthest point of the installation. The supply authority ' +
      'service rules apply in addition to this clause.',
    keywords: [
      'consumer mains', 'mains', 'submains', 'service', 'point of supply',
      'mains size', 'main cable',
    ],
    seeAlso: ['Appendix C', 'Clause 3.6.2', 'Clause 2.5.3'],
  },

  // -- Maximum demand ------------------------------------------------------
  {
    id: 'max-demand',
    standard: S,
    kind: 'appendix',
    locator: 'Appendix C',
    title: 'Maximum demand',
    category: 'Maximum demand',
    summary:
      'Methods for determining the maximum demand of an installation: assessment ' +
      'by calculation using the tabulated diversity factors, by measurement, or by ' +
      'limitation. The tabulated method assigns loads to groups and applies a ' +
      'diversity allowance to each group, recognising that not everything runs at ' +
      'once. The result sets the consumer mains size and the main switch rating.',
    keywords: [
      'maximum demand', 'max demand', 'diversity', 'demand factor', 'load calculation',
      'table c1', 'appendix c', 'connected load',
    ],
    seeAlso: ['Clause 3.5', 'Table C1'],
  },
  {
    id: 'max-demand-table',
    standard: S,
    kind: 'table',
    locator: 'Table C1',
    title: 'Maximum demand — diversity factors by load group',
    category: 'Maximum demand',
    summary:
      'Assigns each load group a diversity rule for each installation type. Load ' +
      'groups cover lighting, socket outlets, cooking appliances, water heating, ' +
      'space heating, air conditioning, motors and other fixed appliances. Rules ' +
      'take several forms: a staircase based on the number of points, a percentage ' +
      'of connected load, or the largest appliance at full rating plus a percentage ' +
      'of the remainder.',
    keywords: ['table c1', 'diversity factor', 'load group', 'demand factor', 'maximum demand table'],
    seeAlso: ['Appendix C'],
  },

  // -- IP ratings ----------------------------------------------------------
  {
    id: 'ip-rating',
    standard: S,
    kind: 'clause',
    locator: 'Clause 1.5.4',
    title: 'Degrees of protection provided by enclosures (IP rating)',
    category: 'Equipment selection',
    summary:
      'How IP ratings are used to select equipment for the external influences at ' +
      'its location. The first digit is protection against solid objects and dust; ' +
      'the second is protection against water. IPX4 is splashing water, IPX5 is ' +
      'jets, IPX7 is temporary immersion. Wet area zones and outdoor locations each ' +
      'imply a minimum IP rating.',
    keywords: ['ip rating', 'ip', 'ingress protection', 'ip56', 'ip66', 'weatherproof', 'waterproof', 'dust'],
    seeAlso: ['Clause 6.2', 'Clause 6.3'],
    numericValues: [
      { label: 'IPX4', value: 'Protected against splashing water', verify: false },
      { label: 'IPX5', value: 'Protected against water jets', verify: false },
      { label: 'IPX7', value: 'Protected against temporary immersion', verify: false },
    ],
  },

  // -- Testing -------------------------------------------------------------
  {
    id: 'verification',
    standard: S,
    kind: 'clause',
    locator: 'Section 8',
    title: 'Verification — testing and inspection',
    category: 'Testing',
    summary:
      'The mandatory tests before an installation is connected or reconnected: ' +
      'continuity of the earthing system, insulation resistance, polarity, correct ' +
      'circuit connections, earth fault loop impedance and RCD operation. Also ' +
      'covers what must be recorded and what must be done when a test fails.',
    keywords: [
      'testing', 'verification', 'insulation resistance', 'continuity', 'polarity',
      'test', 'commissioning', 'inspection', 'certificate',
    ],
    seeAlso: ['Clause 8.3', 'Clause 5.7'],
  },
  {
    id: 'testing-values',
    standard: S,
    kind: 'clause',
    locator: 'Clause 8.3',
    title: 'Test methods and acceptance criteria',
    category: 'Testing',
    summary:
      'The specific test methods and the values a result must meet to be ' +
      'acceptable, including the insulation resistance test voltage and minimum ' +
      'acceptable resistance, and RCD trip time limits.',
    keywords: ['insulation resistance', 'megger', '500v', '1 megohm', 'rcd trip time', 'test values'],
    seeAlso: ['Section 8'],
    numericValues: [
      { label: 'Typical insulation resistance test voltage', value: '500 V DC', verify: true },
      { label: 'Typical minimum insulation resistance', value: '1 MΩ', verify: true },
      { label: 'Typical RCD trip time at rated residual current', value: '≤ 300 ms', verify: true },
    ],
  },

  // -- Special installations ----------------------------------------------
  {
    id: 'solar-pv',
    standard: S,
    kind: 'clause',
    locator: 'Clause 7.3',
    title: 'Electricity generation systems',
    category: 'Renewables',
    summary:
      'Requirements for installations with on-site generation, including solar PV ' +
      'and battery systems. AS/NZS 3000 sets the interface requirements; the ' +
      'detailed design requirements are in AS/NZS 5033 for PV arrays and ' +
      'AS/NZS 4777.1 for grid-connected inverters. Do not rely on AS/NZS 3000 alone ' +
      'for a PV installation.',
    keywords: ['solar', 'pv', 'photovoltaic', 'inverter', 'battery', 'generation', 'grid connect'],
    seeAlso: ['Clause 7.9'],
  },
  {
    id: 'ev-charging',
    standard: S,
    kind: 'clause',
    locator: 'Clause 7.9',
    title: 'Electric vehicle charging installations',
    category: 'EV charging',
    summary:
      'Requirements for electric vehicle supply equipment: dedicated final ' +
      'subcircuits, RCD type selection where the vehicle can produce DC residual ' +
      'current, and load management where the installation cannot support the full ' +
      'charger rating. EV charging is a continuous load, so the circuit must be ' +
      'rated for sustained operation at full current rather than for intermittent ' +
      'duty.',
    keywords: ['ev', 'ev charger', 'electric vehicle', 'evse', 'charging', 'wallbox', 'load management'],
    seeAlso: ['Clause 2.6.3', 'Appendix C'],
  },
  {
    id: 'hazardous-areas',
    standard: S,
    kind: 'clause',
    locator: 'Clause 7.7',
    title: 'Hazardous areas',
    category: 'Special installations',
    summary:
      'Points to the AS/NZS 60079 series for installations in explosive gas or dust ' +
      'atmospheres. Work in classified hazardous areas requires specific competency ' +
      'beyond a general electrical licence.',
    keywords: ['hazardous area', 'explosive', 'ex', 'petrol', 'gas', 'zone classification'],
  },
  {
    id: 'construction-sites',
    standard: S,
    kind: 'clause',
    locator: 'Clause 7.6',
    title: 'Construction and demolition sites',
    category: 'Special installations',
    summary:
      'Points to AS/NZS 3012 for the detailed requirements covering temporary ' +
      'supplies, portable equipment, RCD protection and the periodic inspection and ' +
      'testing regime on construction sites.',
    keywords: ['construction site', 'building site', 'temporary supply', 'site shed', '3012'],
  },
];

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export interface SearchHit {
  entry: ReferenceEntry;
  /** Higher is a better match. */
  score: number;
  /** Which field produced the match, for display. */
  matchedOn: 'locator' | 'title' | 'keyword' | 'summary' | 'category';
}

function normalise(s: string): string {
  return (
    s
      .toLowerCase()
      // Keep a full stop only when it separates digits, so clause numbers like
      // "3.6.2" survive but abbreviations like "r.c.d" collapse to "rcd".
      .replace(/\.(?!\d)/g, (_m, offset: number, whole: string) =>
        /\d/.test(whole[offset - 1] ?? '') ? '.' : '',
      )
      .replace(/[^a-z0-9%. ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * Offline full-text-ish search over the reference index.
 *
 * Scoring, highest first:
 *   exact locator match          > 100
 *   exact keyword match          80
 *   keyword prefix / contains    60
 *   title contains               40
 *   category contains            25
 *   summary contains             10 per distinct query term
 */
export function searchReference(query: string, limit = 25): SearchHit[] {
  const q = normalise(query);
  if (q.length === 0) return [];
  const terms = q.split(' ').filter((t) => t.length > 1);
  if (terms.length === 0) return [];

  const hits: SearchHit[] = [];

  for (const entry of REFERENCE_ENTRIES) {
    const locator = normalise(entry.locator);
    const title = normalise(entry.title);
    const category = normalise(entry.category);
    const summary = normalise(entry.summary);
    const keywords = entry.keywords.map(normalise);

    let score = 0;
    let matchedOn: SearchHit['matchedOn'] = 'summary';

    if (locator === q || locator.replace(/^(clause|table|appendix|figure) /, '') === q) {
      score += 120;
      matchedOn = 'locator';
    } else if (locator.includes(q)) {
      score += 90;
      matchedOn = 'locator';
    }

    for (const kw of keywords) {
      if (kw === q) {
        score += 80;
        if (score >= 80) matchedOn = 'keyword';
      } else if (kw.includes(q) || q.includes(kw)) {
        score += 60;
        if (matchedOn === 'summary') matchedOn = 'keyword';
      } else {
        // Partial term overlap, e.g. "socket height" against "socket outlet height".
        const matchedTerms = terms.filter((t) => kw.includes(t)).length;
        if (matchedTerms > 0) score += 15 * matchedTerms;
      }
    }

    if (title.includes(q)) {
      score += 40;
      if (matchedOn === 'summary') matchedOn = 'title';
    } else {
      const matchedTerms = terms.filter((t) => title.includes(t)).length;
      if (matchedTerms > 0) {
        score += 12 * matchedTerms;
        if (matchedOn === 'summary') matchedOn = 'title';
      }
    }

    if (category.includes(q)) {
      score += 25;
      if (matchedOn === 'summary') matchedOn = 'category';
    }

    for (const t of terms) {
      if (summary.includes(t)) score += 8;
    }

    if (score > 0) hits.push({ entry, score, matchedOn });
  }

  return hits.sort((a, b) => b.score - a.score || a.entry.locator.localeCompare(b.entry.locator)).slice(0, limit);
}

/** All distinct categories, for browsing. */
export function referenceCategories(): string[] {
  return [...new Set(REFERENCE_ENTRIES.map((e) => e.category))].sort();
}

export function entriesInCategory(category: string): ReferenceEntry[] {
  return REFERENCE_ENTRIES.filter((e) => e.category === category);
}

export function entryById(id: string): ReferenceEntry | undefined {
  return REFERENCE_ENTRIES.find((e) => e.id === id);
}

export function entryByLocator(locator: string): ReferenceEntry | undefined {
  const n = normalise(locator);
  return REFERENCE_ENTRIES.find((e) => normalise(e.locator) === n);
}

/** Shown wherever reference content is displayed. */
export const REFERENCE_COPYRIGHT_NOTICE =
  'AS/NZS Standards are copyright Standards Australia and Standards New Zealand. ' +
  'This reference contains clause numbers and original plain-English summaries ' +
  'written for this app — it does not reproduce the text of any Standard. ' +
  'Always read the actual clause in your own licensed copy before relying on it.';
