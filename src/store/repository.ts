/**
 * Offline persistence for jobs, circuits and saved calculations.
 *
 * Backed by AsyncStorage, which is a plain on-device key/value store — no
 * network, no account, no sync. That is the whole point (brief §10).
 *
 * The storage adapter is injectable so the repository can be unit-tested
 * without a device, and so a future build could swap in SQLite or an encrypted
 * store without touching any calling code.
 */

import type { Circuit, Job, JobWithCounts, SavedCalculation } from './types';

export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const KEYS = {
  jobs: 'binkycalc.jobs.v1',
  circuits: 'binkycalc.circuits.v1',
  calculations: 'binkycalc.calculations.v1',
} as const;

/**
 * Monotonic id generator. Uses a counter alongside the timestamp so that two
 * records created in the same millisecond cannot collide.
 */
let idCounter = 0;
export function newId(prefix: string): string {
  idCounter = (idCounter + 1) % 100000;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export class Repository {
  constructor(private readonly storage: StorageAdapter) {}

  // -- generic helpers ----------------------------------------------------

  private async readAll<T>(key: string): Promise<T[]> {
    const raw = await this.storage.getItem(key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      // Corrupt data must not brick the app on a job site. Start clean rather
      // than throwing on every screen.
      return [];
    }
  }

  private async writeAll<T>(key: string, items: T[]): Promise<void> {
    await this.storage.setItem(key, JSON.stringify(items));
  }

  // -- jobs ---------------------------------------------------------------

  async listJobs(): Promise<Job[]> {
    const jobs = await this.readAll<Job>(KEYS.jobs);
    return jobs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async listJobsWithCounts(): Promise<JobWithCounts[]> {
    const [jobs, circuits, calcs] = await Promise.all([
      this.listJobs(),
      this.readAll<Circuit>(KEYS.circuits),
      this.readAll<SavedCalculation>(KEYS.calculations),
    ]);
    return jobs.map((j) => ({
      ...j,
      circuitCount: circuits.filter((c) => c.jobId === j.id).length,
      savedCalculationCount: calcs.filter((c) => c.jobId === j.id).length,
    }));
  }

  async getJob(id: string): Promise<Job | undefined> {
    const jobs = await this.readAll<Job>(KEYS.jobs);
    return jobs.find((j) => j.id === id);
  }

  async createJob(input: Pick<Job, 'name'> & Partial<Job>): Promise<Job> {
    const name = input.name.trim();
    if (name.length === 0) throw new Error('Job name is required.');

    const jobs = await this.readAll<Job>(KEYS.jobs);
    const job: Job = {
      ...input,
      id: newId('job'),
      name,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    await this.writeAll(KEYS.jobs, [...jobs, job]);
    return job;
  }

  async updateJob(id: string, patch: Partial<Omit<Job, 'id' | 'createdAt'>>): Promise<Job> {
    const jobs = await this.readAll<Job>(KEYS.jobs);
    const index = jobs.findIndex((j) => j.id === id);
    if (index === -1) throw new Error(`Job ${id} not found.`);

    const updated: Job = { ...jobs[index], ...patch, id, updatedAt: nowIso() };
    jobs[index] = updated;
    await this.writeAll(KEYS.jobs, jobs);
    return updated;
  }

  /** Deletes a job and everything belonging to it. */
  async deleteJob(id: string): Promise<void> {
    const [jobs, circuits, calcs] = await Promise.all([
      this.readAll<Job>(KEYS.jobs),
      this.readAll<Circuit>(KEYS.circuits),
      this.readAll<SavedCalculation>(KEYS.calculations),
    ]);
    await Promise.all([
      this.writeAll(KEYS.jobs, jobs.filter((j) => j.id !== id)),
      this.writeAll(KEYS.circuits, circuits.filter((c) => c.jobId !== id)),
      this.writeAll(KEYS.calculations, calcs.filter((c) => c.jobId !== id)),
    ]);
  }

  // -- circuits -----------------------------------------------------------

  async listCircuits(jobId: string): Promise<Circuit[]> {
    const circuits = await this.readAll<Circuit>(KEYS.circuits);
    return circuits
      .filter((c) => c.jobId === jobId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getCircuit(id: string): Promise<Circuit | undefined> {
    const circuits = await this.readAll<Circuit>(KEYS.circuits);
    return circuits.find((c) => c.id === id);
  }

  async addCircuit(
    input: Omit<Circuit, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<Circuit> {
    if (!input.jobId) throw new Error('A circuit must belong to a job.');
    if (input.name.trim().length === 0) throw new Error('Circuit name is required.');

    const circuits = await this.readAll<Circuit>(KEYS.circuits);
    const circuit: Circuit = {
      ...input,
      name: input.name.trim(),
      id: newId('ckt'),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    await this.writeAll(KEYS.circuits, [...circuits, circuit]);
    await this.touchJob(input.jobId);
    return circuit;
  }

  async updateCircuit(
    id: string,
    patch: Partial<Omit<Circuit, 'id' | 'jobId' | 'createdAt'>>,
  ): Promise<Circuit> {
    const circuits = await this.readAll<Circuit>(KEYS.circuits);
    const index = circuits.findIndex((c) => c.id === id);
    if (index === -1) throw new Error(`Circuit ${id} not found.`);

    const updated: Circuit = { ...circuits[index], ...patch, id, updatedAt: nowIso() };
    circuits[index] = updated;
    await this.writeAll(KEYS.circuits, circuits);
    await this.touchJob(updated.jobId);
    return updated;
  }

  async deleteCircuit(id: string): Promise<void> {
    const circuits = await this.readAll<Circuit>(KEYS.circuits);
    const circuit = circuits.find((c) => c.id === id);
    await this.writeAll(KEYS.circuits, circuits.filter((c) => c.id !== id));
    if (circuit) await this.touchJob(circuit.jobId);
  }

  // -- saved calculations -------------------------------------------------

  async listCalculations(jobId?: string): Promise<SavedCalculation[]> {
    const calcs = await this.readAll<SavedCalculation>(KEYS.calculations);
    const filtered = jobId === undefined ? calcs : calcs.filter((c) => c.jobId === jobId);
    return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveCalculation(
    input: Omit<SavedCalculation, 'id' | 'createdAt'>,
  ): Promise<SavedCalculation> {
    const calcs = await this.readAll<SavedCalculation>(KEYS.calculations);
    const record: SavedCalculation = {
      ...input,
      id: newId('calc'),
      createdAt: nowIso(),
    };
    await this.writeAll(KEYS.calculations, [...calcs, record]);
    if (input.jobId) await this.touchJob(input.jobId);
    return record;
  }

  async deleteCalculation(id: string): Promise<void> {
    const calcs = await this.readAll<SavedCalculation>(KEYS.calculations);
    await this.writeAll(KEYS.calculations, calcs.filter((c) => c.id !== id));
  }

  // -- maintenance --------------------------------------------------------

  /** Bumps a job's updatedAt so the job list orders by real activity. */
  private async touchJob(jobId: string): Promise<void> {
    const jobs = await this.readAll<Job>(KEYS.jobs);
    const index = jobs.findIndex((j) => j.id === jobId);
    if (index === -1) return;
    jobs[index] = { ...jobs[index], updatedAt: nowIso() };
    await this.writeAll(KEYS.jobs, jobs);
  }

  /** Everything on device, for a backup or export. */
  async exportAll(): Promise<{
    version: 1;
    exportedAt: string;
    jobs: Job[];
    circuits: Circuit[];
    calculations: SavedCalculation[];
  }> {
    const [jobs, circuits, calculations] = await Promise.all([
      this.readAll<Job>(KEYS.jobs),
      this.readAll<Circuit>(KEYS.circuits),
      this.readAll<SavedCalculation>(KEYS.calculations),
    ]);
    return { version: 1, exportedAt: nowIso(), jobs, circuits, calculations };
  }

  async clearAll(): Promise<void> {
    await Promise.all([
      this.storage.removeItem(KEYS.jobs),
      this.storage.removeItem(KEYS.circuits),
      this.storage.removeItem(KEYS.calculations),
    ]);
  }
}

/** In-memory adapter, used by tests and as a fallback. */
export class MemoryStorage implements StorageAdapter {
  private data = new Map<string, string>();

  async getItem(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    this.data.set(key, value);
  }
  async removeItem(key: string): Promise<void> {
    this.data.delete(key);
  }
}
