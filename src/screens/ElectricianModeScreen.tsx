/**
 * Electrician Mode (brief §16).
 *
 * Type the circuit in plain English; the app reads what it can and asks only
 * for what is genuinely missing, then runs a full cable selection.
 */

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
  TextField,
} from '../ui/components';
import { colors, spacing, typography } from '../ui/theme';
import {
  FIELD_OPTIONS,
  MISSING_FIELD_PROMPTS,
  parseCircuitRequest,
  type MissingField,
  type ParsedCircuit,
} from '../engine/nlp/parseRequest';
import { selectCable } from '../engine/calc/cableSelection';
import { amps, mm2, percent } from '../engine/units';
import type { LoadedConductors } from '../engine/types';

const EXAMPLES = [
  '32 A single-phase circuit, 35 m, TPS, clipped direct',
  '63 A three phase submain, 85 m one-way, XLPE copper, buried direct',
  '20 A, 45 m, PVC copper in conduit, 45 degrees C, 4 circuits in a group',
];

export function ElectricianModeScreen() {
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedCircuit | undefined>();
  const [missing, setMissing] = useState<MissingField[]>([]);
  const [understood, setUnderstood] = useState<string[]>([]);
  /** Answers the user gives to the follow-up questions. */
  const [answers, setAnswers] = useState<Partial<ParsedCircuit>>({});
  const [calculated, setCalculated] = useState(false);

  function onParse() {
    const r = parseCircuitRequest(text);
    setParsed(r.parsed);
    setMissing(r.missing);
    setUnderstood(r.understood);
    setAnswers({});
    setCalculated(false);
  }

  const merged: ParsedCircuit = useMemo(() => ({ ...parsed, ...answers }), [parsed, answers]);

  /** Which questions are still unanswered after the user's follow-ups. */
  const outstanding = useMemo(
    () => missing.filter((f) => merged[f] === undefined),
    [missing, merged],
  );

  const result = useMemo(() => {
    if (!calculated || outstanding.length > 0) return undefined;
    const loadedConductors: LoadedConductors = merged.phase === 'three' ? 3 : 2;
    return selectCable({
      designCurrent: merged.designCurrent!,
      voltage: merged.voltage ?? (merged.phase === 'three' ? 400 : 230),
      phase: merged.phase!,
      material: merged.material!,
      insulation: merged.insulation!,
      loadedConductors,
      method: merged.method!,
      ambientC: merged.ambientC!,
      circuitsInGroup: merged.circuitsInGroup!,
      length: merged.length!,
      lengthBasis: merged.lengthBasis!,
      powerFactor: merged.powerFactor,
    });
  }, [calculated, outstanding.length, merged]);

  return (
    <Screen>
      <Section
        title="Describe the circuit"
        subtitle="Plain English. The app reads what it can and asks for the rest — it never guesses."
      >
        <TextField
          label="Your circuit"
          value={text}
          onChange={setText}
          placeholder={EXAMPLES[0]}
          multiline
        />
        <View style={styles.examples}>
          {EXAMPLES.map((e) => (
            <Text key={e} style={styles.example} onPress={() => setText(e)}>
              {e}
            </Text>
          ))}
        </View>
        <Button title="Read it" onPress={onParse} />
      </Section>

      {parsed ? (
        <>
          <Section title="What I understood">
            <Card>
              {understood.length === 0 ? (
                <Text style={styles.nothing}>
                  Nothing recognisable yet. Try including the current in amps and the run
                  length in metres.
                </Text>
              ) : (
                understood.map((u, i) => (
                  <Text key={i} style={styles.understood}>
                    ✓  {u}
                  </Text>
                ))
              )}
            </Card>
          </Section>

          {missing.length > 0 ? (
            <Section
              title="Still needed"
              subtitle="Only the details that cannot be worked out from what you typed."
            >
              {missing.map((field) => (
                <FollowUp
                  key={field}
                  field={field}
                  value={merged[field]}
                  onChange={(v) => setAnswers((a) => ({ ...a, [field]: v }))}
                />
              ))}
            </Section>
          ) : null}

          <Button
            title={outstanding.length > 0 ? `${outstanding.length} answer(s) still needed` : 'Calculate'}
            onPress={() => setCalculated(true)}
            variant={outstanding.length > 0 ? 'secondary' : 'primary'}
          />
        </>
      ) : null}

      {result ? (
        <ResultView
          result={result}
          headline={
            result.ok && result.value ? (
              <Headline
                label="Recommended cable"
                value={
                  result.value.recommendedSize !== undefined
                    ? mm2(result.value.recommendedSize)
                    : 'No suitable size'
                }
                sub={
                  result.value.recommendedSize !== undefined
                    ? `${amps(result.value.deviceRating, 0)} device · earth ${
                        result.value.earthSize ? mm2(result.value.earthSize) : '—'
                      } · Vd ${percent(
                        result.value.candidates.find(
                          (c) => c.size === result.value!.recommendedSize,
                        )?.voltageDropPercent ?? 0,
                      )}`
                    : undefined
                }
                tone={result.value.recommendedSize !== undefined ? 'pass' : 'fail'}
              />
            ) : null
          }
        />
      ) : null}
    </Screen>
  );
}

/** Renders the right kind of input for whichever field is missing. */
function FollowUp({
  field,
  value,
  onChange,
}: {
  field: MissingField;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const prompt = MISSING_FIELD_PROMPTS[field];

  switch (field) {
    case 'phase':
    case 'material':
    case 'insulation':
    case 'lengthBasis':
    case 'method':
      return (
        <OptionPicker
          label={prompt.question}
          options={FIELD_OPTIONS[field] as ReadonlyArray<{ value: string; label: string }>}
          value={value as string | undefined}
          onChange={onChange}
          hint={prompt.hint}
        />
      );
    case 'designCurrent':
      return (
        <NumberField
          label={prompt.question}
          value={value === undefined ? '' : String(value)}
          onChange={(v) => onChange(v === '' ? undefined : Number(v))}
          unit="A"
          hint={prompt.hint}
        />
      );
    case 'length':
      return (
        <NumberField
          label={prompt.question}
          value={value === undefined ? '' : String(value)}
          onChange={(v) => onChange(v === '' ? undefined : Number(v))}
          unit="m"
          hint={prompt.hint}
        />
      );
    case 'ambientC':
      return (
        <NumberField
          label={prompt.question}
          value={value === undefined ? '' : String(value)}
          onChange={(v) => onChange(v === '' ? undefined : Number(v))}
          unit="°C"
          hint={prompt.hint}
        />
      );
    case 'circuitsInGroup':
      return (
        <NumberField
          label={prompt.question}
          value={value === undefined ? '' : String(value)}
          onChange={(v) => onChange(v === '' ? undefined : Number(v))}
          hint={prompt.hint}
        />
      );
  }
}

const styles = StyleSheet.create({
  examples: { marginBottom: spacing.lg },
  example: {
    ...typography.caption,
    color: colors.primary,
    marginBottom: spacing.sm,
    lineHeight: 20,
  },
  understood: { ...typography.body, color: colors.pass, marginBottom: spacing.xs },
  nothing: { ...typography.body, color: colors.textMuted, lineHeight: 22 },
});
