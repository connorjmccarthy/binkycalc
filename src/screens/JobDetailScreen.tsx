/**
 * Job detail: the circuit schedule (brief §8) with live compliance checking
 * (brief §9). Every row is re-checked whenever the screen is shown, so a
 * schedule can never quietly drift out of compliance after an edit.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Button,
  Card,
  DataQualityBanner,
  EmptyState,
  Screen,
  Section,
  WarningCard,
} from '../ui/components';
import { colors, radius, spacing, typography } from '../ui/theme';
import { useRepository } from '../store/RepositoryContext';
import { checkSchedule } from '../engine/calc/circuitSchedule';
import { overallDataStatus } from '../engine/dataQuality';
import { formatRef } from '../engine/standards';
import { amps, mm2, percent } from '../engine/units';
import type { Circuit, Job, SavedCalculation } from '../store/types';
import type { RootStackScreenProps } from '../navigation/types';

export function JobDetailScreen({ route, navigation }: RootStackScreenProps<'JobDetail'>) {
  const { jobId } = route.params;
  const repo = useRepository();
  const [job, setJob] = useState<Job | undefined>();
  const [circuits, setCircuits] = useState<Circuit[]>([]);
  const [calcs, setCalcs] = useState<SavedCalculation[]>([]);

  const load = useCallback(() => {
    repo.getJob(jobId).then(setJob);
    repo.listCircuits(jobId).then(setCircuits);
    repo.listCalculations(jobId).then(setCalcs);
  }, [repo, jobId]);

  useFocusEffect(load);

  // Re-checked whenever the circuits change rather than stored, so a schedule
  // cannot drift out of compliance after an edit. Memoised because a failing
  // row triggers a full size-ladder search.
  const summary = useMemo(
    () =>
      checkSchedule(
        circuits.map((c) => ({
          name: c.name,
          loadAmps: c.loadAmps,
          phase: c.phase,
          voltage: c.voltage,
          cableSizeMm2: c.cableSizeMm2,
          material: c.material,
          insulation: c.insulation,
          method: c.method,
          lengthM: c.lengthM,
          lengthBasis: c.lengthBasis,
          ambientC: c.ambientC,
          circuitsInGroup: c.circuitsInGroup,
          breakerAmps: c.breakerAmps,
          rcdMa: c.rcdMa,
          earthSizeMm2: c.earthSizeMm2,
        })),
      ),
    [circuits],
  );

  const allWarnings = summary.results.flatMap((r) => r.warnings.filter((w) => w.severity === 'fail'));

  function confirmDelete() {
    Alert.alert(
      'Delete this job?',
      'The job, its circuits and its saved calculations will be removed from this device. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await repo.deleteJob(jobId);
            navigation.goBack();
          },
        },
      ],
    );
  }

  if (!job) {
    return (
      <Screen>
        <EmptyState title="Job not found" detail="It may have been deleted." />
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.jobName}>{job.name}</Text>
      {job.address ? <Text style={styles.jobMeta}>{job.address}</Text> : null}

      {circuits.length > 0 ? <DataQualityBanner status={overallDataStatus()} /> : null}

      <Button
        title="+ Add circuit"
        onPress={() => navigation.navigate('CircuitEditor', { jobId })}
      />

      {circuits.length === 0 ? (
        <EmptyState
          title="No circuits yet"
          detail="Add circuits to build a schedule. Each one is checked for capacity, voltage drop and coordination as you go."
        />
      ) : (
        <>
          <Section
            title="Circuit schedule"
            subtitle={`${summary.passing} of ${summary.total} passing`}
          >
            <Card>
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View>
                  <View style={[styles.row, styles.headRow]}>
                    <Text style={[styles.cell, styles.nameCell, styles.headText]}>Circuit</Text>
                    <Text style={[styles.cell, styles.headText]}>Load</Text>
                    <Text style={[styles.cell, styles.headText]}>Cable</Text>
                    <Text style={[styles.cell, styles.headText]}>Breaker</Text>
                    <Text style={[styles.cell, styles.headText]}>RCD</Text>
                    <Text style={[styles.cell, styles.headText]}>Length</Text>
                    <Text style={[styles.cell, styles.headText]}>V.D.</Text>
                    <Text style={[styles.cell, styles.headText]}>Status</Text>
                  </View>

                  {circuits.map((c, i) => {
                    const check = summary.results[i];
                    const pass = check.ok && check.value?.overallPass;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() =>
                          navigation.navigate('CircuitEditor', { jobId, circuitId: c.id })
                        }
                        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                      >
                        <Text style={[styles.cell, styles.nameCell, styles.nameText]} numberOfLines={1}>
                          {c.name}
                        </Text>
                        <Text style={[styles.cell, styles.valueText]}>{amps(c.loadAmps, 0)}</Text>
                        <Text style={[styles.cell, styles.valueText]}>{mm2(c.cableSizeMm2)}</Text>
                        <Text style={[styles.cell, styles.valueText]}>{amps(c.breakerAmps, 0)}</Text>
                        <Text style={[styles.cell, styles.valueText]}>
                          {c.rcdMa === null ? 'No' : `${c.rcdMa} mA`}
                        </Text>
                        <Text style={[styles.cell, styles.valueText]}>{c.lengthM} m</Text>
                        <Text
                          style={[
                            styles.cell,
                            styles.valueText,
                            check.value && !check.value.voltDropPass && styles.failText,
                          ]}
                        >
                          {check.value ? percent(check.value.voltageDropPercent, 1) : '—'}
                        </Text>
                        <Text
                          style={[styles.cell, styles.statusText, pass ? styles.passText : styles.failText]}
                        >
                          {check.ok ? (pass ? 'PASS' : 'FAIL') : 'ERROR'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              <Text style={styles.hint}>Tap a row to edit. Scroll sideways for all columns.</Text>
            </Card>
          </Section>

          {allWarnings.length > 0 ? (
            <Section title={`${allWarnings.length} problem${allWarnings.length === 1 ? '' : 's'} found`}>
              {allWarnings.map((w, i) => (
                <WarningCard
                  key={i}
                  severity={w.severity}
                  title={w.title}
                  detail={w.detail}
                  reference={w.ref ? formatRef(w.ref) : undefined}
                />
              ))}
            </Section>
          ) : (
            <Section>
              <Card>
                <Text style={styles.allGood}>
                  ✓ Every circuit passes capacity, voltage drop and coordination checks with the
                  data currently loaded.
                </Text>
              </Card>
            </Section>
          )}
        </>
      )}

      {calcs.length > 0 ? (
        <Section title="Saved calculations">
          <Card>
            {calcs.map((c) => (
              <View key={c.id} style={styles.calcRow}>
                <Text style={styles.calcTitle}>{c.title}</Text>
                <Text style={styles.calcSummary}>{c.summary}</Text>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <Button title="Delete job" onPress={confirmDelete} variant="danger" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  jobName: { ...typography.display, color: colors.text },
  jobMeta: { ...typography.body, color: colors.textMuted, marginBottom: spacing.lg },

  row: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
  headRow: { borderTopWidth: 0 },
  rowPressed: { backgroundColor: colors.surfaceRaised, borderRadius: radius.sm },
  cell: { width: 78, ...typography.caption, textAlign: 'right', paddingHorizontal: spacing.xs },
  nameCell: { width: 128, textAlign: 'left' },
  headText: { color: colors.textFaint, fontWeight: '600', fontSize: 12 },
  nameText: { color: colors.text, fontWeight: '700', fontSize: 15 },
  valueText: { color: colors.textMuted, fontSize: 14, fontVariant: ['tabular-nums'] },
  statusText: { fontSize: 13, fontWeight: '700' },
  passText: { color: colors.pass },
  failText: { color: colors.fail },
  hint: { ...typography.caption, color: colors.textFaint, marginTop: spacing.md },

  allGood: { ...typography.body, color: colors.pass, lineHeight: 23 },

  calcRow: { paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  calcTitle: { ...typography.bodyBold, color: colors.text },
  calcSummary: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
});
