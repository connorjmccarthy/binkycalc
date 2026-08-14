/**
 * Core domain types for the BinkyCalc calculation engine.
 *
 * The engine is pure TypeScript. It MUST NOT import from React, React Native,
 * or any UI/platform module. This keeps it unit-testable in plain Node and
 * satisfies the "central calculation engine, separated from the UI" requirement.
 */

// ---------------------------------------------------------------------------
// Standards referencing (brief §11 — every result identifies its source)
// ---------------------------------------------------------------------------

/** Identifier for a published standard, versioned so future editions can be added. */
export interface StandardId {
  /** e.g. "AS/NZS 3000" */
  designation: string;
  /** e.g. "2018" */
  edition: string;
  /** e.g. "Amendment 2 (2021)" — optional */
  amendment?: string;
}

/** A citation attached to a calculation, table or reference entry. */
export interface StandardRef {
  standard: StandardId;
  /** e.g. "Table C1", "Clause 3.6.2" */
  locator: string;
  /** Human readable note about what is being cited. */
  note?: string;
}

/**
 * Provenance of a bundled dataset.
 *
 * `verified` means: the numbers in this table have been checked, value by
 * value, against a legally obtained copy of the cited Standard by a competent
 * person, and that check is recorded in docs/DATA_VERIFICATION.md.
 *
 * Anything else must surface a warning to the user. See docs/DATA_VERIFICATION.md.
 */
export type DatasetStatus = 'verified' | 'unverified' | 'derived' | 'illustrative';

export interface Dataset<T> {
  id: string;
  title: string;
  status: DatasetStatus;
  ref: StandardRef;
  /** Free-text note on where the numbers came from and what is assumed. */
  provenance: string;
  data: T;
}

// ---------------------------------------------------------------------------
// Result envelope (brief §9 and §14 — never give an answer without the working)
// ---------------------------------------------------------------------------

export type Severity = 'info' | 'warning' | 'fail';

export interface Warning {
  severity: Severity;
  /** Short machine-stable code, e.g. "VOLTAGE_DROP_EXCEEDED". */
  code: string;
  title: string;
  detail: string;
  ref?: StandardRef;
}

/** One line of shown working. */
export interface CalcStep {
  label: string;
  /** The formula or rule applied, in plain text. */
  expression?: string;
  /** Formatted result of this step, including units. */
  value?: string;
  note?: string;
}

export interface CalcResult<T> {
  /** false when the calculation could not be completed (bad/missing input). */
  ok: boolean;
  /** The structured numeric outcome. Undefined when `ok` is false. */
  value?: T;
  /** Shown working — always populated, even on failure, up to the failure point. */
  steps: CalcStep[];
  /** Compliance / sanity findings. A `fail` here does NOT make `ok` false: the
   *  calculation succeeded, the design failed. Both need to be visible. */
  warnings: Warning[];
  /** Assumptions the engine made that the user did not supply. */
  assumptions: string[];
  /** Every standard referenced while producing this result. */
  references: StandardRef[];
  /** Worst dataset status touched by this calculation. */
  dataStatus: DatasetStatus;
  /** Populated when ok === false. */
  errors: string[];
}

// ---------------------------------------------------------------------------
// Electrical primitives
// ---------------------------------------------------------------------------

export type PhaseConfig = 'single' | 'three';

export type ConductorMaterial = 'copper' | 'aluminium';

/**
 * Insulation / cable temperature class.
 * V-75 and V-90 are thermoplastic (PVC); X-90 is thermosetting (XLPE).
 */
export type InsulationType = 'V-75' | 'V-90' | 'X-90';

/** Number of current-carrying (loaded) conductors in the cable. */
export type LoadedConductors = 2 | 3 | 4;

export type InstallationMethodId =
  | 'unenclosed-spaced'
  | 'unenclosed-surface'
  | 'enclosed-conduit-air'
  | 'enclosed-wall'
  | 'partially-surrounded-insulation'
  | 'completely-surrounded-insulation'
  | 'buried-direct'
  | 'buried-enclosed';

export interface InstallationMethod {
  id: InstallationMethodId;
  name: string;
  description: string;
  /** True when the run is underground (changes which derating factors apply). */
  underground: boolean;
  /** Reference ambient/soil temperature the base current ratings assume (°C). */
  baseAmbientC: number;
}

/** How the user measured the cable length (brief §4 — a common error source). */
export type LengthBasis = 'one-way' | 'total-circuit';
