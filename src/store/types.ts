/**
 * Job and circuit schedule domain types (brief §7 and §8).
 *
 * Everything here is stored on-device. Nothing in this layer performs network
 * access — the app is fully functional with no connection.
 */

import type {
  ConductorMaterial,
  InsulationType,
  InstallationMethodId,
  LengthBasis,
  PhaseConfig,
} from '../engine/types';

export interface Job {
  id: string;
  name: string;
  /** Free text: address, client, job number. */
  client?: string;
  address?: string;
  notes?: string;
  /** ISO 8601. */
  createdAt: string;
  updatedAt: string;
  /** Maximum demand result stored against the job, if calculated. */
  maximumDemandAmps?: number;
  maximumDemandNote?: string;
}

export interface Circuit {
  id: string;
  jobId: string;
  /** e.g. "Lights — Kitchen", "GPOs — Bed 1". */
  name: string;
  /** Design current, amperes. */
  loadAmps: number;
  phase: PhaseConfig;
  voltage: number;
  cableSizeMm2: number;
  material: ConductorMaterial;
  insulation: InsulationType;
  method: InstallationMethodId;
  lengthM: number;
  lengthBasis: LengthBasis;
  ambientC: number;
  circuitsInGroup: number;
  /** Protective device rating, amperes. */
  breakerAmps: number;
  /** RCD rated residual current in mA, or null for no RCD. */
  rcdMa: number | null;
  earthSizeMm2?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** A calculation the user chose to keep. */
export interface SavedCalculation {
  id: string;
  jobId?: string;
  /** Which calculator produced it. */
  calculator: string;
  title: string;
  /** The input object, so the calculation can be reopened and edited. */
  input: unknown;
  /** Headline result for the list view, e.g. "6 mm² — 2.1% Vd". */
  summary: string;
  createdAt: string;
}

export interface JobWithCounts extends Job {
  circuitCount: number;
  savedCalculationCount: number;
}
