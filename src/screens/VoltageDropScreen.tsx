import React, { useMemo, useState } from 'react';
import {
  Button,
  Headline,
  NumberField,
  OptionPicker,
  ResultView,
  Screen,
  Section,
} from '../ui/components';
import { calculateVoltageDrop } from '../engine/calc/voltageDrop';
import { sizesFor } from '../engine/data/conductors';
import { VOLT_DROP_LIMITS, type VoltDropLimitId } from '../engine/data/protection';
import { percent, volts } from '../engine/units';
import type {
  ConductorMaterial,
  InsulationType,
  LengthBasis,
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

/**
 * Length basis is presented as a first-class choice with no default, because
 * silently assuming one is how factor-of-two errors happen (brief §4).
 */
const LENGTH_BASES = [
  { value: 'one-way' as LengthBasis, label: 'One-way run' },
  { value: 'total-circuit' as LengthBasis, label: 'Total circuit' },
];

const LIMITS = (Object.keys(VOLT_DROP_LIMITS) as VoltDropLimitId[]).map((k) => ({
  value: k,
  label: `${VOLT_DROP_LIMITS[k].percent}%`,
}));

export function VoltageDropScreen() {
  const [current, setCurrent] = useState('20');
  const [phase, setPhase] = useState<PhaseConfig>('single');
  const [voltage, setVoltage] = useState('230');
  const [material, setMaterial] = useState<ConductorMaterial>('copper');
  const [insulation, setInsulation] = useState<InsulationType>('V-75');
  const [size, setSize] = useState(2.5);
  const [length, setLength] = useState('30');
  const [lengthBasis, setLengthBasis] = useState<LengthBasis>('one-way');
  const [powerFactor, setPowerFactor] = useState('1');
  const [limitId, setLimitId] = useState<VoltDropLimitId>('total');
  const [submitted, setSubmitted] = useState(false);

  const sizeOptions = useMemo(
    () => sizesFor(material).map((s) => ({ value: s, label: `${s}` })),
    [material],
  );

  const result = useMemo(() => {
    if (!submitted) return undefined;
    return calculateVoltageDrop({
      current: Number(current),
      voltage: Number(voltage),
      phase,
      material,
      size,
      length: Number(length),
      lengthBasis,
      powerFactor: Number(powerFactor),
      insulation,
      limitPercent: VOLT_DROP_LIMITS[limitId].percent,
    });
  }, [
    submitted, current, voltage, phase, material, size, length, lengthBasis,
    powerFactor, insulation, limitId,
  ]);

  function onPhaseChange(p: PhaseConfig) {
    setPhase(p);
    // Move the voltage to the matching nominal unless the user has typed
    // something non-standard, which we leave alone.
    if (voltage === '230' || voltage === '400') setVoltage(p === 'three' ? '400' : '230');
  }

  function onMaterialChange(m: ConductorMaterial) {
    setMaterial(m);
    // Aluminium is not made below 16 mm²; move the selection rather than
    // leaving an impossible combination on screen.
    if (m === 'aluminium' && size < 16) setSize(16);
  }

  return (
    <Screen>
      <Section title="Load">
        <NumberField label="Current" value={current} onChange={setCurrent} unit="A" />
        <OptionPicker label="Supply" options={PHASES} value={phase} onChange={onPhaseChange} />
        <NumberField label="Nominal voltage" value={voltage} onChange={setVoltage} unit="V" />
        <NumberField
          label="Power factor"
          value={powerFactor}
          onChange={setPowerFactor}
          hint="1.0 for resistive loads. Motors and electronics are lower."
        />
      </Section>

      <Section title="Cable">
        <OptionPicker label="Conductor" options={MATERIALS} value={material} onChange={onMaterialChange} />
        <OptionPicker label="Insulation" options={INSULATIONS} value={insulation} onChange={setInsulation} />
        <OptionPicker label="Size (mm²)" options={sizeOptions} value={size} onChange={setSize} />
      </Section>

      <Section
        title="Length"
        subtitle="Getting this wrong doubles or halves the answer. Be sure which one you measured."
      >
        <NumberField label="Cable length" value={length} onChange={setLength} unit="m" />
        <OptionPicker
          label="That length is"
          options={LENGTH_BASES}
          value={lengthBasis}
          onChange={setLengthBasis}
          hint={
            lengthBasis === 'one-way'
              ? 'One-way: switchboard to load, measured once along the cable route.'
              : 'Total circuit: the full there-and-back conductor length.'
          }
        />
      </Section>

      <Section title="Limit">
        <OptionPicker
          label="Test against"
          options={LIMITS}
          value={limitId}
          onChange={setLimitId}
          hint={VOLT_DROP_LIMITS[limitId].label}
        />
      </Section>

      <Button title="Calculate" onPress={() => setSubmitted(true)} />

      {result ? (
        <ResultView
          result={result}
          headline={
            result.ok && result.value ? (
              <Headline
                label="Voltage drop"
                value={percent(result.value.voltageDropPercent)}
                sub={`${volts(result.value.voltageDrop)} lost · ${volts(
                  result.value.voltageAtLoad,
                )} at the load · ${result.value.pass ? 'PASS' : 'FAIL'}`}
                tone={result.value.pass ? 'pass' : 'fail'}
              />
            ) : null
          }
        />
      ) : null}
    </Screen>
  );
}
