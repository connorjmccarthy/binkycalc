import { MemoryStorage, Repository, newId } from './repository';
import type { Circuit } from './types';

function makeRepo(): Repository {
  return new Repository(new MemoryStorage());
}

const circuitInput = (jobId: string, name = 'Lights'): Omit<Circuit, 'id' | 'createdAt' | 'updatedAt'> => ({
  jobId,
  name,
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
});

describe('offline repository', () => {
  it('starts empty', async () => {
    const repo = makeRepo();
    expect(await repo.listJobs()).toEqual([]);
    expect(await repo.listCalculations()).toEqual([]);
  });

  it('creates and reads back a job', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Smith Residence', address: '12 Example St' });

    expect(job.id).toMatch(/^job_/);
    expect(job.name).toBe('Smith Residence');
    expect(await repo.getJob(job.id)).toEqual(job);
    expect(await repo.listJobs()).toHaveLength(1);
  });

  it('trims the job name and rejects an empty one', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: '  Padded  ' });
    expect(job.name).toBe('Padded');
    await expect(repo.createJob({ name: '   ' })).rejects.toThrow(/required/i);
  });

  it('updates a job without changing its id or creation time', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Original' });
    const updated = await repo.updateJob(job.id, { name: 'Renamed', notes: 'A note' });

    expect(updated.id).toBe(job.id);
    expect(updated.createdAt).toBe(job.createdAt);
    expect(updated.name).toBe('Renamed');
    expect(updated.notes).toBe('A note');
  });

  it('throws when updating a job that does not exist', async () => {
    await expect(makeRepo().updateJob('nope', { name: 'x' })).rejects.toThrow(/not found/i);
  });

  it('adds circuits to a job and lists them in creation order', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });

    await repo.addCircuit(circuitInput(job.id, 'Lights'));
    await repo.addCircuit(circuitInput(job.id, 'GPOs'));
    await repo.addCircuit(circuitInput(job.id, 'Oven'));

    const circuits = await repo.listCircuits(job.id);
    expect(circuits.map((c) => c.name)).toEqual(['Lights', 'GPOs', 'Oven']);
  });

  it('keeps circuits from different jobs separate', async () => {
    const repo = makeRepo();
    const a = await repo.createJob({ name: 'A' });
    const b = await repo.createJob({ name: 'B' });

    await repo.addCircuit(circuitInput(a.id, 'A1'));
    await repo.addCircuit(circuitInput(b.id, 'B1'));

    expect((await repo.listCircuits(a.id)).map((c) => c.name)).toEqual(['A1']);
    expect((await repo.listCircuits(b.id)).map((c) => c.name)).toEqual(['B1']);
  });

  it('requires a job and a name for a circuit', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });
    await expect(repo.addCircuit(circuitInput('', 'x'))).rejects.toThrow(/belong to a job/i);
    await expect(repo.addCircuit(circuitInput(job.id, '  '))).rejects.toThrow(/required/i);
  });

  it('updates and deletes a circuit', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });
    const circuit = await repo.addCircuit(circuitInput(job.id));

    const updated = await repo.updateCircuit(circuit.id, { cableSizeMm2: 2.5, breakerAmps: 16 });
    expect(updated.cableSizeMm2).toBe(2.5);
    expect(updated.breakerAmps).toBe(16);

    await repo.deleteCircuit(circuit.id);
    expect(await repo.listCircuits(job.id)).toHaveLength(0);
  });

  it('deletes a job with everything belonging to it', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });
    const other = await repo.createJob({ name: 'Other' });

    await repo.addCircuit(circuitInput(job.id));
    await repo.addCircuit(circuitInput(other.id));
    await repo.saveCalculation({
      jobId: job.id, calculator: 'voltage-drop', title: 'VD', input: {}, summary: '2.1%',
    });

    await repo.deleteJob(job.id);

    expect(await repo.getJob(job.id)).toBeUndefined();
    expect(await repo.listCircuits(job.id)).toHaveLength(0);
    expect(await repo.listCalculations(job.id)).toHaveLength(0);
    // The other job is untouched.
    expect(await repo.listCircuits(other.id)).toHaveLength(1);
  });

  it('saves calculations, newest first', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });

    await repo.saveCalculation({
      jobId: job.id, calculator: 'cable-size', title: 'First', input: {}, summary: '6 mm²',
    });
    await new Promise((r) => setTimeout(r, 2));
    await repo.saveCalculation({
      jobId: job.id, calculator: 'cable-size', title: 'Second', input: {}, summary: '4 mm²',
    });

    const calcs = await repo.listCalculations(job.id);
    expect(calcs[0].title).toBe('Second');
  });

  it('lists calculations not attached to any job', async () => {
    const repo = makeRepo();
    await repo.saveCalculation({
      calculator: 'ohms-law', title: 'Quick', input: {}, summary: '10 A',
    });
    expect(await repo.listCalculations()).toHaveLength(1);
  });

  it('reports circuit and calculation counts per job', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });
    await repo.addCircuit(circuitInput(job.id, 'A'));
    await repo.addCircuit(circuitInput(job.id, 'B'));
    await repo.saveCalculation({
      jobId: job.id, calculator: 'vd', title: 'x', input: {}, summary: 'y',
    });

    const [withCounts] = await repo.listJobsWithCounts();
    expect(withCounts.circuitCount).toBe(2);
    expect(withCounts.savedCalculationCount).toBe(1);
  });

  it('survives corrupt stored data rather than throwing on every screen', async () => {
    const storage = new MemoryStorage();
    await storage.setItem('binkycalc.jobs.v1', '{not valid json');
    const repo = new Repository(storage);
    expect(await repo.listJobs()).toEqual([]);
  });

  it('exports everything for backup', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });
    await repo.addCircuit(circuitInput(job.id));

    const dump = await repo.exportAll();
    expect(dump.version).toBe(1);
    expect(dump.jobs).toHaveLength(1);
    expect(dump.circuits).toHaveLength(1);
    expect(dump.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('clears everything', async () => {
    const repo = makeRepo();
    const job = await repo.createJob({ name: 'Job' });
    await repo.addCircuit(circuitInput(job.id));
    await repo.clearAll();
    expect(await repo.listJobs()).toHaveLength(0);
    expect(await repo.listCircuits(job.id)).toHaveLength(0);
  });
});

describe('id generation', () => {
  it('never collides, even within the same millisecond', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 5000; i++) ids.add(newId('x'));
    expect(ids.size).toBe(5000);
  });

  it('uses the given prefix', () => {
    expect(newId('job')).toMatch(/^job_/);
  });
});
