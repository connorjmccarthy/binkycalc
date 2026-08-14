/**
 * Data provenance (brief §11 and §14).
 *
 * Every number in the app is traceable to a source, and this screen is where
 * that is stated plainly rather than buried in a licence dialog.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, DataQualityBanner, Screen, Section } from '../ui/components';
import { colors, spacing, typography } from '../ui/theme';
import {
  ALL_DATASETS,
  allDataVerified,
  describeStatus,
  overallDataStatus,
} from '../engine/dataQuality';
import { REGISTERED_STANDARDS, formatRef, formatStandard } from '../engine/standards';
import { REFERENCE_COPYRIGHT_NOTICE } from '../engine/reference/asnzs3000';

export function DataProvenanceScreen() {
  return (
    <Screen>
      <DataQualityBanner status={overallDataStatus()} />

      <Section title="Why this screen exists">
        <Card>
          <Text style={styles.body}>
            Every calculation in this app depends on tabulated data. A calculation can be
            arithmetically perfect and still be wrong if the table behind it is wrong. So
            each dataset carries its own provenance, and any result that touches unverified
            data says so at the top rather than in the small print.
          </Text>
        </Card>
      </Section>

      <Section
        title="Bundled datasets"
        subtitle={
          allDataVerified()
            ? 'All datasets verified against their cited Standard.'
            : 'Datasets marked below still need checking against a licensed copy of the Standard.'
        }
      >
        {ALL_DATASETS.map((d) => (
          <View key={d.id} style={styles.dataset}>
            <View style={styles.datasetHeader}>
              <Text style={styles.datasetTitle}>{d.title}</Text>
              <View
                style={[
                  styles.pill,
                  d.status === 'verified' ? styles.pillOk : styles.pillBad,
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    d.status === 'verified' ? styles.pillTextOk : styles.pillTextBad,
                  ]}
                >
                  {d.status}
                </Text>
              </View>
            </View>
            <Text style={styles.datasetRef}>{formatRef(d.ref)}</Text>
            <Text style={styles.datasetStatus}>{describeStatus(d.status)}</Text>
            <Text style={styles.datasetProvenance}>{d.provenance}</Text>
          </View>
        ))}
      </Section>

      <Section title="Standards this app references">
        <Card>
          {REGISTERED_STANDARDS.map((s) => (
            <Text key={formatStandard(s)} style={styles.standard}>
              {formatStandard(s)}
            </Text>
          ))}
          <Text style={styles.note}>
            Requirements from different Standards are never mixed without naming the source.
            Each result lists every Standard it drew on.
          </Text>
        </Card>
      </Section>

      <Section title="Copyright">
        <Card>
          <Text style={styles.body}>{REFERENCE_COPYRIGHT_NOTICE}</Text>
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { ...typography.body, color: colors.text, lineHeight: 24 },
  dataset: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  datasetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  datasetTitle: { ...typography.bodyBold, color: colors.text, flex: 1, paddingRight: spacing.sm },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 999 },
  pillOk: { backgroundColor: colors.passDim },
  pillBad: { backgroundColor: colors.warnDim },
  pillText: { ...typography.caption, fontWeight: '700', fontSize: 11 },
  pillTextOk: { color: colors.pass },
  pillTextBad: { color: colors.warn },
  datasetRef: { ...typography.caption, color: colors.primary, marginTop: spacing.xs },
  datasetStatus: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  datasetProvenance: {
    ...typography.caption,
    color: colors.textFaint,
    marginTop: spacing.sm,
    lineHeight: 19,
  },
  standard: { ...typography.body, color: colors.text, marginBottom: spacing.xs },
  note: { ...typography.caption, color: colors.textMuted, marginTop: spacing.md, lineHeight: 19 },
});
