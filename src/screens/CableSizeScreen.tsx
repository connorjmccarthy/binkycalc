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
import { colors, radius, spacing, typography } from '../ui/theme';
import { selectCable, type SizeCandidate } from '../engine/calc/cableSelection';
import { INSTALLATION_METHODS } from '../engine/data/installation';
import { VOLT_DROP_LIMITS, type VoltDropLimitId } from '../engine/data/protection';
import { amps, mm2, percent } from '../engine/units';
import type {
  ConductorMaterial,
  InsulationType,
  InstallationMethodId,
  LengthBasis,
  LoadedConductors,
  PhaseConfig,
} from '../engine/types';

const PHASES = [
  { value: 'single' as PhaseConfig, label: 'Single phase' },
  { value: 'three' as PhaseConfig, label: 'Three phase' },
];
const MATERIALS = [
  { value: 'copper' as ConductorMaterial, label: 'Copper' },
  { value: 'aluminium' as ConductorMaterial, label: 'Aluminium' },
];
const INSULATIONS = [
  { value: 'V-75' as InsulationType, label: 'V-75' },
  { value: 'V-90' as InsulationType, label: 'V-90' },
  { value: 'X-90' as InsulationType, label: 'X-90' },
];
const LENGTH_BASES = [
  { value: 'one-way' as LengthBasis, label: 'One-way run' },
  { value: 'total-circuit' as LengthBasis, label: 'Total circuit' },
];
const METHODS = INSTALLATION_METHODS.map((m) => ({ value: m.id, label: m.name }));
const LIMITS = (Object.keys(VOLT_DROP_LIMITS) as VoltDropLimitId[]).map((k) => ({
  value: k,
  label: `${VOLT_DROP_LIMITS[k].percent}%`,
}));

const GOVERNING_LABEL = {
  capacity: 'current-carrying capacity',
  'voltage-drop': 'voltage drop',
  'minimum-size': 'the minimum size rule',
} as const;

export function CableSizeScreen() {
  const [designCurrent, setDesignCurrent] = useState('32');
  const [phase, setPhase] = useState<PhaseConfig>('single');
  const [voltage, setVoltage] = useState('230');
  const [material, setMaterial] = useState<ConductorMaterial>('copper');
  const [insulation, setInsulation] = useState<InsulationType>('V-75');
  const [method, setMethod] = useState<InstallationMethodId>('unenclosed-surface');
  const [ambientC, setAmbientC] = useState('30');
  const [circuitsInGroup, setCircuitsInGroup] = useState('1');
  const [length, setLength] = useState('35');
  const [lengthBasis, setLengthBasis] = useState<LengthBasis>('one-way');
  const [limitId, setLimitId] = useState<VoltDropLimitId>('total');
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(() => {
    if (!submitted) return undefined;
    const loadedConductors: LoadedConductors = phase === 'three' ? 3 : 2;
    return selectCable({
      designCurrent: Number(designCurrent),
      voltage: Number(voltage),
      phase,
      material,
      insulation,
      loadedConductors,
      method,
      ambientC: Number(ambientC),
      circuitsInGroup: Number(circuitsInGroup),
      length: Number(length),
      lengthBasis,
      voltDropLimitPercent: VOLT_DROP_LIMITS[limitId].percent,
    });
  }, [
    submitted, designCurrent, voltage, phase, material, insulation, method,
    ambientC, circuitsInGroup, length, lengthBasis, limitId,
  ]);

  const methodDescription = INSTALLATION_METHODS.find((m) => m.id === method)?.description;

  return (
    <Screen>
      <Section title="Load">
        <NumberField label="Design current (Ib)" value={designCurrent} onChange={setDesignCurrent} unit="A" />
        <OptionPicker
          label="Supply"
          options={PHASES}
          value={phase}
          onChange={(p) => {
            setPhase(p);
            if (voltage === '230' || voltage === '400') setVoltage(p === 'three' ? '400' : '230');
          }}
        />
        <NumberField label="Nominal voltage" value={voltage} onChange={setVoltage} unit="V" />
      </Section>

      <Section title="Cable">
        <OptionPicker
          label="Conductor"
          options={MATERIALS}
          value={material}
          onChange={setMaterial}
        />
        <OptionPicker label="Insulation" options={INSULATIONS} value={insulation} onChange={setInsulation} />
      </Section>

      <Section title="Installation">
        <OptionPicker
          label="Method"
          options={METHODS}
          value={method}
          onChange={setMethod}
          hint={methodDescription}
        />
        <NumberField label="Ambient temperature" value={ambientC} onChange={setAmbientC} unit="°C" />
        <NumberField
          label="Circuits in the group"
          value={circuitsInGroup}
          onChange={setCircuitsInGroup}
          hint="Include this circuit. Enter 1 if it runs on its own."
        />
      </Section>

      <Section title="Length">
        <NumberField label="Cable length" value={length} onChange={setLength} unit="m" />
        <OptionPicker
          label="That length is"
          options={LENGTH_BASES}
          value={lengthBasis}
          onChange={setLengthBasis}
        />
        <OptionPicker label="Voltage drop limit" options={LIMITS} value={limitId} onChange={setLimitId} />
      </Section>

      <Button title="Select cable" onPress={() => setSubmitted(true)} />

      {result ? (
        <ResultView
          result={result}
          headline={
            result.ok && result.value ? (
              <>
                <Headline
                  label="Recommended"
                  value={
                    result.value.recommendedSize !== undefined
                      ? mm2(result.value.recommendedSize)
                      : 'No suitable size'
                  }
                  sub={
                    result.value.recommendedSize !== undefined
                      ? `${amps(result.value.deviceRating, 0)} device · earth ${
                          result.value.earthSize ? mm2(result.value.earthSize) : '—'
                        } · governed by ${
                          GOVERNING_LABEL[result.value.governingConstraint ?? 'capacity']
                        }`
                      : 'Every available size fails at least one constraint'
                  }
                  tone={result.value.recommendedSize !== undefined ? 'pass' : 'fail'}
                />
                <SizeLadder
                  candidates={result.value.candidates}
                  recommended={result.value.recommendedSize}
                  deviceRating={result.value.deviceRating}
                />
              </>
            ) : null
          }
        />
      ) : null}
    </Screen>
  );
}

/**
 * The whole point of this screen: show every size and why each one passed or
 * failed, rather than emitting "6 mm²" with no justification (brief §3).
 */
function SizeLadder({
  candidates,
  recommended,
  deviceRating,
}: {
  candidates: SizeCandidate[];
  recommended?: number;
  deviceRating: number;
}) {
  // Showing all 20 sizes buries the answer. Show everything up to the winner
  // (so the rejections are visible) plus a couple above it for context.
  const winnerIndex = candidates.findIndex((c) => c.size === recommended);
  const upper = winnerIndex >= 0 ? Math.min(candidates.length, winnerIndex + 3) : candidates.length;
  const shown = candidates.slice(0, upper);

  return (
    <Section title="Why this size" subtitle={`Each size tested against a ${amps(deviceRating, 0)} device`}>
      <Card>
        <View style={[styles.row, styles.headerRow]}>
          <Text style={[styles.cell, styles.cellSize, styles.headerText]}>Size</Text>
          <Text style={[styles.cell, styles.headerText]}>Capacity</Text>
          <Text style={[styles.cell, styles.headerText]}>V.D.</Text>
          <Text style={[styles.cell, styles.cellVerdict, styles.headerText]}>Verdict</Text>
        </View>

        {shown.map((c) => {
          const isWinner = c.size === recommended;
          return (
            <View key={c.size}>
              <View style={[styles.row, isWinner && styles.rowWinner]}>
                <Text style={[styles.cell, styles.cellSize, styles.sizeText]}>
                  {isWinner ? '✓ ' : ''}
                  {c.size}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.valueText,
                    c.capacityVerdict === 'FAIL' && styles.failText,
                  ]}
                >
                  {amps(c.deratedCapacity)}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.valueText,
                    c.voltDropVerdict === 'FAIL' && styles.failText,
                  ]}
                >
                  {percent(c.voltageDropPercent, 1)}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.cellVerdict,
                    styles.verdictText,
                    c.overall === 'PASS' ? styles.passText : styles.failText,
                  ]}
                >
                  {c.overall}
                </Text>
              </View>
              {c.failureReasons.length > 0 ? (
                <Text style={styles.reason}>{c.failureReasons.join(' · ')}</Text>
              ) : null}
            </View>
          );
        })}

        {upper < candidates.length ? (
          <Text style={styles.more}>
            {candidates.length - upper} larger size
            {candidates.length - upper === 1 ? '' : 's'} also pass
          </Text>
        ) : null}
      </Card>
    </Section>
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
  headerRow: { borderTopWidth: 0, paddingTop: 0 },
  rowWinner: {
    backgroundColor: colors.passDim,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    marginHorizontal: -spacing.sm,
  },
  cell: { flex: 1, ...typography.body },
  cellSize: { flex: 0.8 },
  cellVerdict: { flex: 0.8, textAlign: 'right' },
  headerText: { ...typography.label, color: colors.textFaint, fontSize: 12 },
  sizeText: { color: colors.text, fontWeight: '700' },
  valueText: { color: colors.textMuted, ...typography.mono, fontSize: 14 },
  verdictText: { ...typography.label, fontSize: 13 },
  passText: { color: colors.pass },
  failText: { color: colors.fail },
  reason: {
    ...typography.caption,
    color: colors.textFaint,
    paddingBottom: spacing.sm,
    fontStyle: 'italic',
  },
  more: { ...typography.caption, color: colors.textFaint, paddingTop: spacing.md },
});
