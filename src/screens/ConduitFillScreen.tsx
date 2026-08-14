import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import {
  Button,
  Card,
  Headline,
  OptionPicker,
  ResultView,
  Screen,
  Section,
} from '../ui/components';
import { colors, radius, spacing, typography } from '../ui/theme';
import { calculateConduitFill, type ConduitCableEntry } from '../engine/calc/conduitFill';
import {
  CABLE_FORM_LABELS,
  SPACE_FACTOR_LIMITS,
  conduitSizes,
  type CableForm,
  type ConduitRunType,
} from '../engine/data/conduit';
import { sizesFor } from '../engine/data/conductors';
import { mm2, percent } from '../engine/units';

const FORMS = (Object.keys(CABLE_FORM_LABELS) as CableForm[]).map((k) => ({
  value: k,
  label: CABLE_FORM_LABELS[k],
}));
const RUN_TYPES = (Object.keys(SPACE_FACTOR_LIMITS) as ConduitRunType[]).map((k) => ({
  value: k,
  label: SPACE_FACTOR_LIMITS[k].label,
}));
const CONDUITS = [
  { value: 0, label: 'Size it for me' },
  ...conduitSizes().map((c) => ({ value: c.nominal, label: c.label })),
];
const SIZES = sizesFor('copper').map((s) => ({ value: s, label: `${s}` }));

export function ConduitFillScreen() {
  const [cables, setCables] = useState<ConduitCableEntry[]>([
    { size: 2.5, form: 'single', quantity: 6 },
  ]);
  const [draftSize, setDraftSize] = useState(2.5);
  const [draftForm, setDraftForm] = useState<CableForm>('single');
  const [draftQty, setDraftQty] = useState(1);
  const [conduit, setConduit] = useState(0);
  const [runType, setRunType] = useState<ConduitRunType>('straight');
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(() => {
    if (!submitted) return undefined;
    return calculateConduitFill({
      conduitNominal: conduit === 0 ? undefined : conduit,
      cables,
      runType,
    });
  }, [submitted, conduit, cables, runType]);

  function addCable() {
    setCables((prev) => [...prev, { size: draftSize, form: draftForm, quantity: draftQty }]);
    setSubmitted(false);
  }

  function removeCable(index: number) {
    setCables((prev) => prev.filter((_, i) => i !== index));
    setSubmitted(false);
  }

  return (
    <Screen>
      <Section title="Cables in the enclosure">
        <Card>
          {cables.length === 0 ? (
            <Text style={styles.empty}>No cables added yet.</Text>
          ) : (
            cables.map((c, i) => (
              <View key={i} style={styles.cableRow}>
                <Text style={styles.cableText}>
                  {c.quantity} × {mm2(c.size)} {CABLE_FORM_LABELS[c.form]}
                </Text>
                <Pressable onPress={() => removeCable(i)} hitSlop={12}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            ))
          )}
        </Card>
      </Section>

      <Section title="Add a cable">
        <OptionPicker label="Size (mm²)" options={SIZES} value={draftSize} onChange={setDraftSize} />
        <OptionPicker label="Form" options={FORMS} value={draftForm} onChange={setDraftForm} />
        <OptionPicker
          label="Quantity"
          options={[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => ({ value: n, label: `${n}` }))}
          value={draftQty}
          onChange={setDraftQty}
        />
        <Button title="Add" onPress={addCable} variant="secondary" />
      </Section>

      <Section title="Enclosure">
        <OptionPicker label="Conduit" options={CONDUITS} value={conduit} onChange={setConduit} />
        <OptionPicker
          label="Run"
          options={RUN_TYPES}
          value={runType}
          onChange={setRunType}
          hint={`Permitted space factor ${percent(SPACE_FACTOR_LIMITS[runType].limit * 100, 0)}`}
        />
      </Section>

      <Button title="Check fill" onPress={() => setSubmitted(true)} />

      {result ? (
        <ResultView
          result={result}
          headline={
            result.ok && result.value ? (
              <Headline
                label={conduit === 0 ? 'Smallest suitable conduit' : 'Space factor'}
                value={
                  conduit === 0
                    ? result.value.recommendedConduit
                      ? `${result.value.recommendedConduit} mm`
                      : 'None fits'
                    : percent((result.value.spaceFactor ?? 0) * 100)
                }
                sub={
                  conduit === 0
                    ? `${result.value.cableCount} cables, ${result.value.totalCableArea} mm² total`
                    : `Limit ${percent(result.value.spaceFactorLimit * 100, 0)} · ${
                        result.value.pass ? 'PASS' : 'FAIL'
                      }`
                }
                tone={
                  conduit === 0
                    ? result.value.recommendedConduit
                      ? 'pass'
                      : 'fail'
                    : result.value.pass
                      ? 'pass'
                      : 'fail'
                }
              />
            ) : null
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  cableText: { ...typography.body, color: colors.text, flex: 1 },
  remove: {
    ...typography.label,
    color: colors.fail,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  empty: { ...typography.body, color: colors.textMuted },
});
