import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Button, EmptyState, NavRow, Screen, Section, TextField } from '../ui/components';
import { useRepository } from '../store/RepositoryContext';
import type { JobWithCounts } from '../store/types';
import type { RootStackScreenProps } from '../navigation/types';

export function JobsScreen({ navigation }: RootStackScreenProps<'Jobs'>) {
  const repo = useRepository();
  const [jobs, setJobs] = useState<JobWithCounts[]>([]);
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    repo.listJobsWithCounts().then(setJobs);
  }, [repo]);

  // Reload on focus so returning from a job detail shows updated counts.
  useFocusEffect(load);

  async function createJob() {
    if (name.trim().length === 0) return;
    const job = await repo.createJob({ name });
    setName('');
    setAdding(false);
    load();
    navigation.navigate('JobDetail', { jobId: job.id });
  }

  return (
    <Screen>
      {adding ? (
        <Section title="New job">
          <TextField
            label="Job name"
            value={name}
            onChange={setName}
            placeholder="Smith Residence"
          />
          <Button title="Create" onPress={createJob} />
          <Button title="Cancel" onPress={() => setAdding(false)} variant="secondary" />
        </Section>
      ) : (
        <Button title="+ New job" onPress={() => setAdding(true)} />
      )}

      <Section title="Current jobs">
        {jobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            detail="Create a job to keep circuit schedules and saved calculations together. Everything stays on this device."
          />
        ) : (
          jobs.map((j) => (
            <NavRow
              key={j.id}
              title={j.name}
              subtitle={`${j.circuitCount} circuit${j.circuitCount === 1 ? '' : 's'} · ${
                j.savedCalculationCount
              } saved calculation${j.savedCalculationCount === 1 ? '' : 's'}`}
              onPress={() => navigation.navigate('JobDetail', { jobId: j.id })}
            />
          ))
        )}
      </Section>
    </Screen>
  );
}
