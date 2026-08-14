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
import {
  calculateFaultLoop,
  calculateShortCircuit,
} from '../engine/calc/earthFault';
import { sizesFor } from '../engine/data/conductors';
import { MCB_CURVES, MCB_RATINGS, type McbCurve } from '../engine/data/protection';
import { amps, metres, ohms, round } from '../engine/units';
import type { ConductorMaterial, PhaseConfig } from '../engine/types';

const MODES = [
  { value: 'loop', label: 'Earth fault loop' },
  { value: 'pssc', label: 'Fault current' },
];
const MATERIALS = [
  { value: 'copper' as ConductorMaterial, label: 'Copper' },
  { value: 'aluminium' as ConductorMaterial, label: 'Aluminium' },
];
const CURVES = (Object.keys(MCB_CURVES) as McbCurve[]).map((k) => ({
  value: k,
  label: `Type ${k}`,
}));
const RATINGS = MCB_RATINGS.map((r) => ({ value: r, label: `${r}` }));
const PHASES = [
  { value: 'single' as PhaseConfig, label: 'Single phase' },
  { value: 'three' as PhaseConfig, label: 'Three phase' },
];

export function FaultLoopScreen() {
  const [mode, setMode] = useState('loop');

  // Loop impedance inputs
  const [voltage, setVoltage] = useState('230');
  const [ze, setZe] = useState('0.35');
  const [material, setMaterial] = useState<ConductorMaterial>('copper');
  const [activeSize, setActiveSize] = useState(2.5);
  const [earthSize, setEarthSize] = useState(2.5);
  const [length, setLength] = useState('30');
  const [rating, setRating] = useState(20);
  const [curve, setCurve] = useState<McbCurve>('C');

  // Fault current inputs
  const [scVoltage, setScVoltage] = useState('400');
  const [scPhase, setScPhase] = useState<PhaseConfig>('three');
  const [scZ, setScZ] = useState('0.05');

  const [submitted, setSubmitted] = useState(false);

  const sizeOptions = useMemo(
    () => sizesFor(material).map((s) => ({ value: s, label: `${s}` })),
    [material],
  );

  const loopResult = useMemo(() => {
    if (!submitted || mode !== 'loop') return undefined;
    return calculateFaultLoop({
      voltage: Number(voltage),
      externalImpedance: Number(ze),
      material,
      activeSize,
      earthSize,
      length: Number(length),
      deviceRating: rating,
      curve,
    });
  }, [submitted, mode, voltage, ze, material, activeSize, earthSize, length, rating, curve]);

  const scResult = useMemo(() => {
    if (!submitted || mode !== 'pssc') return undefined;
    return calculateShortCircuit({
      voltage: Number(scVoltage),
      phase: scPhase,
      sourceImpedance: Number(scZ),
    });
  }, [submitted, mode, scVoltage, scPhase, scZ]);

  return (
    <Screen>
      <Section>
        <OptionPicker
          label="Calculate"
          options={MODES}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setSubmitted(false);
          }}
        />
      </Section>

      {mode === 'loop' ? (
        <>
          <Section title="Supply">
            <NumberField label="Phase to earth voltage" value={voltage} onChange={setVoltage} unit="V" />
            <NumberField
              label="External loop impedance (Ze)"
              value={ze}
              onChange={setZe}
              unit="Ω"
              hint="Measured at the origin, or the value given by the supply authority."
            />
          </Section>
          <Section title="Circuit">
            <OptionPicker label="Conductor" options={MATERIALS} value={material} onChange={setMaterial} />
            <OptionPicker label="Active size (mm²)" options={sizeOptions} value={activeSize} onChange={setActiveSize} />
            <OptionPicker label="Earth size (mm²)" options={sizeOptions} value={earthSize} onChange={setEarthSize} />
            <NumberField label="One-way length" value={length} onChange={setLength} unit="m" />
          </Section>
          <Section title="Protective device">
            <OptionPicker label="Rating (A)" options={RATINGS} value={rating} onChange={setRating} />
            <OptionPicker
              label="Curve"
              options={CURVES}
              value={curve}
              onChange={setCurve}
              hint={MCB_CURVES[curve].use}
            />
          </Section>
        </>
      ) : (
        <Section title="At the point of interest">
          <OptionPicker label="Supply" options={PHASES} value={scPhase} onChange={setScPhase} />
          <NumberField label="Nominal voltage" value={scVoltage} onChange={setScVoltage} unit="V" />
          <NumberField
            label="Source impedance"
            value={scZ}
            onChange={setScZ}
            unit="Ω"
            hint="Transformer plus cable impedance back to the source."
          />
        </Section>
      )}

      <Button title="Calculate" onPress={() => setSubmitted(true)} />

      {loopResult ? (
        <ResultView
          result={loopResult}
          headline={
            loopResult.ok && loopResult.value ? (
              <Headline
                label="Earth fault loop impedance"
                value={ohms(loopResult.value.totalImpedance, 3)}
                sub={`Limit ${ohms(loopResult.value.maxPermittedImpedance, 3)} · ${amps(
                  loopResult.value.faultCurrent,
                  0,
                )} fault current · max run ${metres(loopResult.value.maxLength)}`}
                tone={loopResult.value.pass ? 'pass' : 'fail'}
              />
            ) : null
          }
        />
      ) : null}

      {scResult ? (
        <ResultView
          result={scResult}
          headline={
            scResult.ok && scResult.value ? (
              <Headline
                label="Prospective short-circuit current"
                value={`${round(scResult.value.pssc / 1000, 2)} kA`}
                sub={`Devices need at least ${scResult.value.requiredBreakingCapacityKa} kA breaking capacity`}
              />
            ) : null
          }
        />
      ) : null}
    </Screen>
  );
}
