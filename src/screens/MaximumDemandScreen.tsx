import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Button,
  Card,
  Headline,
  NumberField,
  OptionPicker,
  ResultView,
  Screen,
  Section,
} from '../ui/components';
import { colors, spacing, typography } from '../ui/theme';
import { calculateMaximumDemand, type DemandEntry } from '../engine/calc/maximumDemand';
import {
  INSTALLATION_TYPE_LABELS,
  loadGroupsFor,
  type InstallationType,
} from '../engine/data/maxDemand';
import { amps, round } from '../engine/units';
import type { PhaseConfig } from '../engine/types';

const INSTALLATION_TYPES = (
  Object.keys(INSTALLATION_TYPE_LABELS) as InstallationType[]
).map((k) => ({ value: k, label: INSTALLATION_TYPE_LABELS[k] }));

const PHASES = [
  { value: 'single' as PhaseConfig, label: 'Single phase' },
  { value: 'three' as PhaseConfig, label: 'Three phase' },
];

const UNIT_LABEL = { points: 'points', watts: 'W', amps: 'A' } as const;

export function MaximumDemandScreen() {
  const [installationType, setInstallationType] = useState<InstallationType>('single-domestic');
  const [phase, setPhase] = useState<PhaseConfig>('single');
  const [dwellings, setDwellings] = useState('4');
  /** Raw text keyed by "groupId" and "groupId.largest". */
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const groups = useMemo(() => loadGroupsFor(installationType), [installationType]);

  const entries: DemandEntry[] = useMemo(
    () =>
      groups.flatMap<DemandEntry>((g) => {
        const quantity = Number(values[g.id] ?? '');
        if (!Number.isFinite(quantity) || quantity <= 0) return [];
        const largest = Number(values[`${g.id}.largest`] ?? '');
        return [
          {
            groupId: g.id,
            quantity,
            largestItem: Number.isFinite(largest) && largest > 0 ? largest : undefined,
          },
        ];
      }),
    [groups, values],
  );

  const result = useMemo(() => {
    if (!submitted) return undefined;
    return calculateMaximumDemand({
      installationType,
      phase,
      entries,
      dwellings: installationType === 'multiple-domestic' ? Number(dwellings) : undefined,
    });
  }, [submitted, installationType, phase, entries, dwellings]);

  function set(key: string, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  return (
    <Screen>
      <Section title="Installation">
        <OptionPicker
          label="Type"
          options={INSTALLATION_TYPES}
          value={installationType}
          onChange={(t) => {
            setInstallationType(t);
            setSubmitted(false);
          }}
        />
        <OptionPicker label="Supply" options={PHASES} value={phase} onChange={setPhase} />
        {installationType === 'multiple-domestic' ? (
          <NumberField
            label="Number of dwellings"
            value={dwellings}
            onChange={setDwellings}
            hint="Used for the per-dwelling cross-check."
          />
        ) : null}
      </Section>

      <Section
        title="Loads"
        subtitle="Leave a group blank if it does not apply. Each group carries its own diversity rule."
      >
        {groups.map((g) => {
          const rule = g.rules[installationType]!;
          const needsLargest = rule.kind === 'largest-plus';
          return (
            <View key={g.id} style={styles.group}>
              <NumberField
                label={`${g.id} · ${g.name}`}
                value={values[g.id] ?? ''}
                onChange={(v) => set(g.id, v)}
                unit={UNIT_LABEL[g.unit]}
                hint={g.hint ?? g.description}
                placeholder="0"
              />
              {needsLargest && Number(values[g.id] ?? 0) > 0 ? (
                <NumberField
                  label="Largest single appliance in this group"
                  value={values[`${g.id}.largest`] ?? ''}
                  onChange={(v) => set(`${g.id}.largest`, v)}
                  unit={UNIT_LABEL[g.unit]}
                  hint="Required: this group takes the largest at 100% plus a share of the rest."
                />
              ) : null}
            </View>
          );
        })}
      </Section>

      <Button title="Calculate maximum demand" onPress={() => setSubmitted(true)} />

      {result ? (
        <ResultView
          result={result}
          headline={
            result.ok && result.value ? (
              <>
                <Headline
                  label="Maximum demand"
                  value={amps(result.value.maximumDemandAmps)}
                  sub={`${result.value.maximumDemandKva} kVA · connected ${amps(
                    result.value.totalConnectedAmps,
                  )} · overall diversity ${round(result.value.overallDiversity, 2)}`}
                />
                <Section title="By load group">
                  <Card>
                    {result.value.lines.map((l) => (
                      <View key={l.groupId} style={styles.line}>
                        <View style={styles.lineHeader}>
                          <Text style={styles.lineName}>
                            {l.groupId} · {l.groupName}
                          </Text>
                          <Text style={styles.lineDemand}>{amps(l.demandAmps)}</Text>
                        </View>
                        <Text style={styles.lineRule}>{l.ruleDescription}</Text>
                      </View>
                    ))}
                  </Card>
                </Section>
              </>
            ) : null
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.xs },
  line: { paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  lineHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  lineName: { ...typography.bodyBold, color: colors.text, flex: 1 },
  lineDemand: { ...typography.bodyBold, color: colors.text, ...typography.mono },
  lineRule: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs, lineHeight: 19 },
});
