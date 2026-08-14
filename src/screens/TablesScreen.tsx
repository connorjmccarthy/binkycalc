import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, DataQualityBanner, OptionPicker, Screen, Section } from '../ui/components';
import { colors, spacing, typography } from '../ui/theme';
import { INSTALLATION_METHODS, baseCcc } from '../engine/data/installation';
import { resistanceAt, sizesFor, reactance } from '../engine/data/conductors';
import { minimumEarthSize } from '../engine/data/protection';
import { ALL_DATASETS, describeStatus, overallDataStatus } from '../engine/dataQuality';
import { formatRef } from '../engine/standards';
import { round } from '../engine/units';
import type { ConductorMaterial, InsulationType, LoadedConductors } from '../engine/types';

const MATERIALS = [
  { value: 'copper' as ConductorMaterial, label: 'Copper' },
  { value: 'aluminium' as ConductorMaterial, label: 'Aluminium' },
];
const INSULATIONS = [
  { value: 'V-75' as InsulationType, label: 'V-75' },
  { value: 'V-90' as InsulationType, label: 'V-90' },
  { value: 'X-90' as InsulationType, label: 'X-90' },
];
const CORES = [
  { value: 2 as LoadedConductors, label: '2 loaded' },
  { value: 3 as LoadedConductors, label: '3 loaded' },
];

/** Browsable cable tables (brief §12 — "Reference → Tables"). */
export function TablesScreen() {
  const [material, setMaterial] = useState<ConductorMaterial>('copper');
  const [insulation, setInsulation] = useState<InsulationType>('V-75');
  const [cores, setCores] = useState<LoadedConductors>(2);

  const sizes = useMemo(() => sizesFor(material), [material]);
  const methods = INSTALLATION_METHODS.filter((m) => !m.id.includes('insulation'));

  return (
    <Screen>
      <DataQualityBanner status={overallDataStatus()} />

      <Section title="Filters">
        <OptionPicker label="Conductor" options={MATERIALS} value={material} onChange={setMaterial} />
        <OptionPicker label="Insulation" options={INSULATIONS} value={insulation} onChange={setInsulation} />
        <OptionPicker label="Loaded conductors" options={CORES} value={cores} onChange={setCores} />
      </Section>

      <Section
        title="Current-carrying capacity (A)"
        subtitle="Before any derating. Scroll sideways for more installation methods."
      >
        <Card>
          <ScrollView horizontal showsHorizontalScrollIndicator>
            <View>
              <View style={[styles.row, styles.headRow]}>
                <Text style={[styles.cell, styles.sizeCell, styles.headText]}>mm²</Text>
                {methods.map((m) => (
                  <Text key={m.id} style={[styles.cell, styles.headText]} numberOfLines={2}>
                    {m.name}
                  </Text>
                ))}
              </View>
              {sizes.map((s) => (
                <View key={s} style={styles.row}>
                  <Text style={[styles.cell, styles.sizeCell, styles.sizeText]}>{s}</Text>
                  {methods.map((m) => {
                    const v = baseCcc({
                      material, insulation, size: s, method: m.id, loadedConductors: cores,
                    });
                    return (
                      <Text key={m.id} style={[styles.cell, styles.valueText]}>
                        {v === undefined ? '—' : round(v, 0)}
                      </Text>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        </Card>
      </Section>

      <Section title="Conductor impedance and earthing">
        <Card>
          <View style={[styles.row, styles.headRow]}>
            <Text style={[styles.cell, styles.sizeCell, styles.headText]}>mm²</Text>
            <Text style={[styles.cell, styles.headText]}>R @75°C</Text>
            <Text style={[styles.cell, styles.headText]}>X</Text>
            <Text style={[styles.cell, styles.headText]}>Min earth</Text>
          </View>
          {sizes.map((s) => (
            <View key={s} style={styles.row}>
              <Text style={[styles.cell, styles.sizeCell, styles.sizeText]}>{s}</Text>
              <Text style={[styles.cell, styles.valueText]}>
                {round(resistanceAt(material, s, 75), 4)}
              </Text>
              <Text style={[styles.cell, styles.valueText]}>{round(reactance(s), 4)}</Text>
              <Text style={[styles.cell, styles.valueText]}>{minimumEarthSize(s) ?? '—'}</Text>
            </View>
          ))}
          <Text style={styles.units}>Resistance and reactance in Ω/km per conductor.</Text>
        </Card>
      </Section>

      <Section title="Where these numbers come from">
        <Card>
          {ALL_DATASETS.map((d) => (
            <View key={d.id} style={styles.dataset}>
              <Text style={styles.datasetTitle}>{d.title}</Text>
              <Text style={styles.datasetRef}>{formatRef(d.ref)}</Text>
              <Text
                style={[
                  styles.datasetStatus,
                  d.status === 'verified' ? styles.statusOk : styles.statusBad,
                ]}
              >
                {d.status.toUpperCase()} — {describeStatus(d.status)}
              </Text>
            </View>
          ))}
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  headRow: { borderTopWidth: 0 },
  cell: { width: 96, ...typography.caption, textAlign: 'right', paddingHorizontal: spacing.xs },
  sizeCell: { width: 64, textAlign: 'left' },
  headText: { color: colors.textFaint, fontWeight: '600', fontSize: 12 },
  sizeText: { color: colors.text, fontWeight: '700', fontSize: 14 },
  valueText: { color: colors.textMuted, fontSize: 14, fontVariant: ['tabular-nums'] },
  units: { ...typography.caption, color: colors.textFaint, marginTop: spacing.md },

  dataset: { paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  datasetTitle: { ...typography.bodyBold, color: colors.text },
  datasetRef: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  datasetStatus: { ...typography.caption, marginTop: spacing.xs, fontWeight: '600' },
  statusOk: { color: colors.pass },
  statusBad: { color: colors.warn },
});
