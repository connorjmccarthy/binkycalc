/**
 * Home screen (brief §12).
 *
 * Flat list of destinations, no nesting: every calculator is one tap from here,
 * and its result is the second tap. Nothing is hidden behind a menu.
 */

import React from 'react';
import { Text, StyleSheet, View } from 'react-native';
import { NavRow, Screen, Section, DataQualityBanner } from '../ui/components';
import { colors, spacing, typography } from '../ui/theme';
import { overallDataStatus } from '../engine/dataQuality';
import type { RootStackScreenProps } from '../navigation/types';

interface Destination {
  title: string;
  subtitle: string;
  route: keyof import('../navigation/types').RootStackParamList;
}

const CALCULATORS: Destination[] = [
  { title: 'Electrician Mode', subtitle: 'Describe the circuit in plain English', route: 'ElectricianMode' },
  { title: 'Maximum Demand', subtitle: 'Diversity by load group, AS/NZS 3000 Appendix C', route: 'MaximumDemand' },
  { title: 'Cable Size', subtitle: 'Selection with every size shown pass or fail', route: 'CableSize' },
  { title: 'Voltage Drop', subtitle: 'Single and three phase, one-way or total length', route: 'VoltageDrop' },
  { title: 'Cable Derating', subtitle: 'Ambient, grouping, burial depth and soil', route: 'Derating' },
  { title: 'Conduit Fill', subtitle: 'Space factor and conduit sizing', route: 'ConduitFill' },
  { title: 'Fault Loop & Fault Current', subtitle: 'Zs, disconnection and breaking capacity', route: 'FaultLoop' },
  { title: 'Power & Current', subtitle: 'kW, kVA, amps, power factor, Ohm\'s law', route: 'Power' },
];

const REFERENCE: Destination[] = [
  { title: 'Search the Standards', subtitle: 'Clauses, tables and plain-English summaries', route: 'ReferenceSearch' },
  { title: 'Cable Tables', subtitle: 'Capacity, resistance and derating data', route: 'Tables' },
  { title: 'Data Provenance', subtitle: 'Where every number in this app comes from', route: 'DataProvenance' },
];

const JOBS: Destination[] = [
  { title: 'Jobs', subtitle: 'Circuit schedules and saved calculations', route: 'Jobs' },
];

export function HomeScreen({ navigation }: RootStackScreenProps<'Home'>) {
  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.wordmark}>BinkyCalc</Text>
        <Text style={styles.tagline}>
          Australian electrical calculations. Works with no connection.
        </Text>
      </View>

      <DataQualityBanner status={overallDataStatus()} />

      <Section title="Calculators">
        {CALCULATORS.map((d) => (
          <NavRow
            key={d.route}
            title={d.title}
            subtitle={d.subtitle}
            onPress={() => navigation.navigate(d.route as never)}
          />
        ))}
      </Section>

      <Section title="Reference">
        {REFERENCE.map((d) => (
          <NavRow
            key={d.route}
            title={d.title}
            subtitle={d.subtitle}
            onPress={() => navigation.navigate(d.route as never)}
          />
        ))}
      </Section>

      <Section title="Jobs">
        {JOBS.map((d) => (
          <NavRow
            key={d.route}
            title={d.title}
            subtitle={d.subtitle}
            onPress={() => navigation.navigate(d.route as never)}
          />
        ))}
      </Section>

      <Text style={styles.footer}>
        A design aid, not a substitute for the Standards or your own judgement.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.xl },
  wordmark: { ...typography.display, color: colors.text, fontSize: 34 },
  tagline: { ...typography.body, color: colors.textMuted, marginTop: spacing.xs },
  footer: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'center',
    marginTop: spacing.lg,
    fontStyle: 'italic',
  },
});
