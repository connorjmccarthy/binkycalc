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
import { calculateDerating } from '../engine/calc/derating';
import { INSTALLATION_METHODS, getInstallationMethod } from '../engine/data/installation';
import type { GroupingArrangement } from '../engine/data/derating';
import { factor } from '../engine/units';
import type { InsulationType, InstallationMethodId } from '../engine/types';

const INSULATIONS = [
  { value: 'V-75' as InsulationType, label: 'V-75' },
  { value: 'V-90' as InsulationType, label: 'V-90' },
  { value: 'X-90' as InsulationType, label: 'X-90' },
];
const METHODS = INSTALLATION_METHODS.map((m) => ({ value: m.id, label: m.name }));
const ARRANGEMENTS = [
  { value: 'enclosed' as GroupingArrangement, label: 'Bunched / enclosed' },
  { value: 'spaced' as GroupingArrangement, label: 'Spaced / on tray' },
];

export function DeratingScreen() {
  const [insulation, setInsulation] = useState<InsulationType>('V-75');
  const [method, setMethod] = useState<InstallationMethodId>('unenclosed-surface');
  const [ambientC, setAmbientC] = useState('40');
  const [circuits, setCircuits] = useState('3');
  const [arrangement, setArrangement] = useState<GroupingArrangement>('enclosed');
  const [depth, setDepth] = useState('0.5');
  const [soil, setSoil] = useState('1.2');
  const [submitted, setSubmitted] = useState(false);

  const underground = getInstallationMethod(method).underground;

  const result = useMemo(() => {
    if (!submitted) return undefined;
    return calculateDerating({
      insulation,
      method,
      ambientC: Number(ambientC),
      circuitsInGroup: Number(circuits),
      groupingArrangement: underground ? 'buried' : arrangement,
      burialDepthM: underground ? Number(depth) : undefined,
      soilResistivity: underground ? Number(soil) : undefined,
    });
  }, [submitted, insulation, method, ambientC, circuits, arrangement, depth, soil, underground]);

  return (
    <Screen>
      <Section title="Cable and installation">
        <OptionPicker label="Insulation" options={INSULATIONS} value={insulation} onChange={setInsulation} />
        <OptionPicker
          label="Installation method"
          options={METHODS}
          value={method}
          onChange={setMethod}
          hint={getInstallationMethod(method).description}
        />
      </Section>

      <Section title="Conditions">
        <NumberField
          label={underground ? 'Soil temperature' : 'Ambient air temperature'}
          value={ambientC}
          onChange={setAmbientC}
          unit="°C"
          hint={
            underground
              ? 'Base for buried cables is 25 °C.'
              : 'Base is 30 °C. Australian roof spaces routinely reach 50–60 °C.'
          }
        />
        <NumberField
          label="Circuits in the group"
          value={circuits}
          onChange={setCircuits}
          hint="Include this circuit. Enter 1 if it runs on its own."
        />
        {!underground && Number(circuits) > 1 ? (
          <OptionPicker
            label="How are they arranged?"
            options={ARRANGEMENTS}
            value={arrangement}
            onChange={setArrangement}
          />
        ) : null}
        {underground ? (
          <>
            <NumberField label="Burial depth" value={depth} onChange={setDepth} unit="m" />
            <NumberField
              label="Soil thermal resistivity"
              value={soil}
              onChange={setSoil}
              unit="K·m/W"
              hint="Reference is 1.2. Dry sand and rocky fill are worse."
            />
          </>
        ) : null}
      </Section>

      <Button title="Calculate derating" onPress={() => setSubmitted(true)} />

      {result ? (
        <ResultView
          result={result}
          headline={
            result.ok && result.value ? (
              <>
                <Headline
                  label="Combined rating factor"
                  value={factor(result.value.totalFactor)}
                  sub={`A 100 A cable becomes ${(100 * result.value.totalFactor).toFixed(1)} A`}
                  tone={result.value.totalFactor < 0.5 ? 'fail' : 'neutral'}
                />
                <Section title="Contributing factors">
                  <Card>
                    {result.value.components.map((c) => (
                      <View key={c.id} style={styles.row}>
                        <View style={styles.rowBody}>
                          <Text style={styles.rowLabel}>{c.label}</Text>
                          <Text style={styles.rowDetail}>{c.detail}</Text>
                        </View>
                        <Text style={styles.rowFactor}>{factor(c.factor)}</Text>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowBody: { flex: 1 },
  rowLabel: { ...typography.bodyBold, color: colors.text },
  rowDetail: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  rowFactor: { ...typography.title, color: colors.text, ...typography.mono },
});
