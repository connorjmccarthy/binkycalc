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
  calculatePower,
  calculatePowerFactorCorrection,
  solveOhmsLaw,
} from '../engine/calc/basics';
import { amps, ohms, round, volts, watts } from '../engine/units';
import type { PhaseConfig } from '../engine/types';

const MODES = [
  { value: 'power', label: 'Power ↔ current' },
  { value: 'ohms', label: "Ohm's law" },
  { value: 'pfc', label: 'PF correction' },
];
const PHASES = [
  { value: 'single' as PhaseConfig, label: 'Single phase' },
  { value: 'three' as PhaseConfig, label: 'Three phase' },
];
const DIRECTIONS = [
  { value: 'toCurrent', label: 'Power → current' },
  { value: 'toPower', label: 'Current → power' },
];

/** Blank string means "not supplied", which the engine treats as unknown. */
function num(s: string): number | undefined {
  if (s.trim() === '') return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

export function PowerScreen() {
  const [mode, setMode] = useState('power');
  const [submitted, setSubmitted] = useState(false);

  const [phase, setPhase] = useState<PhaseConfig>('single');
  const [direction, setDirection] = useState('toCurrent');
  const [voltage, setVoltage] = useState('230');
  const [power, setPower] = useState('4600');
  const [current, setCurrent] = useState('20');
  const [pf, setPf] = useState('1');
  const [efficiency, setEfficiency] = useState('1');

  const [oV, setOV] = useState('230');
  const [oI, setOI] = useState('10');
  const [oR, setOR] = useState('');
  const [oP, setOP] = useState('');

  const [pfcPower, setPfcPower] = useState('50000');
  const [pfcExisting, setPfcExisting] = useState('0.75');
  const [pfcTarget, setPfcTarget] = useState('0.95');
  const [pfcVoltage, setPfcVoltage] = useState('400');

  const powerResult = useMemo(() => {
    if (!submitted || mode !== 'power') return undefined;
    return calculatePower({
      phase,
      voltage: num(voltage),
      power: direction === 'toCurrent' ? num(power) : undefined,
      current: direction === 'toPower' ? num(current) : undefined,
      powerFactor: num(pf),
      efficiency: num(efficiency),
    });
  }, [submitted, mode, phase, direction, voltage, power, current, pf, efficiency]);

  const ohmsResult = useMemo(() => {
    if (!submitted || mode !== 'ohms') return undefined;
    return solveOhmsLaw({
      voltage: num(oV),
      current: num(oI),
      resistance: num(oR),
      power: num(oP),
    });
  }, [submitted, mode, oV, oI, oR, oP]);

  const pfcResult = useMemo(() => {
    if (!submitted || mode !== 'pfc') return undefined;
    return calculatePowerFactorCorrection({
      realPowerW: Number(pfcPower),
      existingPf: Number(pfcExisting),
      targetPf: Number(pfcTarget),
      voltage: Number(pfcVoltage),
      phase,
    });
  }, [submitted, mode, pfcPower, pfcExisting, pfcTarget, pfcVoltage, phase]);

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

      {mode === 'power' ? (
        <Section title="Load">
          <OptionPicker label="Supply" options={PHASES} value={phase} onChange={setPhase} />
          <OptionPicker label="Direction" options={DIRECTIONS} value={direction} onChange={setDirection} />
          <NumberField label="Nominal voltage" value={voltage} onChange={setVoltage} unit="V" />
          {direction === 'toCurrent' ? (
            <NumberField label="Real power" value={power} onChange={setPower} unit="W" />
          ) : (
            <NumberField label="Line current" value={current} onChange={setCurrent} unit="A" />
          )}
          <NumberField label="Power factor" value={pf} onChange={setPf} />
          {direction === 'toCurrent' ? (
            <NumberField
              label="Efficiency"
              value={efficiency}
              onChange={setEfficiency}
              hint="For motors: shaft power ÷ electrical input. Use 1 for resistive loads."
            />
          ) : null}
        </Section>
      ) : null}

      {mode === 'ohms' ? (
        <Section title="Enter any two" subtitle="Leave the other two blank.">
          <NumberField label="Voltage" value={oV} onChange={setOV} unit="V" placeholder="—" />
          <NumberField label="Current" value={oI} onChange={setOI} unit="A" placeholder="—" />
          <NumberField label="Resistance" value={oR} onChange={setOR} unit="Ω" placeholder="—" />
          <NumberField label="Power" value={oP} onChange={setOP} unit="W" placeholder="—" />
        </Section>
      ) : null}

      {mode === 'pfc' ? (
        <Section title="Installation">
          <OptionPicker label="Supply" options={PHASES} value={phase} onChange={setPhase} />
          <NumberField label="Nominal voltage" value={pfcVoltage} onChange={setPfcVoltage} unit="V" />
          <NumberField label="Real power" value={pfcPower} onChange={setPfcPower} unit="W" />
          <NumberField label="Existing power factor" value={pfcExisting} onChange={setPfcExisting} />
          <NumberField label="Target power factor" value={pfcTarget} onChange={setPfcTarget} />
        </Section>
      ) : null}

      <Button title="Calculate" onPress={() => setSubmitted(true)} />

      {powerResult ? (
        <ResultView
          result={powerResult}
          headline={
            powerResult.ok && powerResult.value ? (
              <Headline
                label={direction === 'toCurrent' ? 'Line current' : 'Real power'}
                value={
                  direction === 'toCurrent'
                    ? amps(powerResult.value.current, 2)
                    : watts(powerResult.value.realPower, 0)
                }
                sub={`${round(powerResult.value.apparentPower / 1000, 2)} kVA · ${round(
                  powerResult.value.reactivePower / 1000,
                  2,
                )} kVAr`}
              />
            ) : null
          }
        />
      ) : null}

      {ohmsResult ? (
        <ResultView
          result={ohmsResult}
          headline={
            ohmsResult.ok && ohmsResult.value ? (
              <Headline
                label="Solved"
                value={`${amps(ohmsResult.value.current, 2)}`}
                sub={`${volts(ohmsResult.value.voltage)} · ${ohms(
                  ohmsResult.value.resistance,
                  2,
                )} · ${watts(ohmsResult.value.power, 1)}`}
              />
            ) : null
          }
        />
      ) : null}

      {pfcResult ? (
        <ResultView
          result={pfcResult}
          headline={
            pfcResult.ok && pfcResult.value ? (
              <Headline
                label="Correction required"
                value={`${round(pfcResult.value.kvarRequired, 1)} kVAr`}
                sub={`${amps(pfcResult.value.currentBefore, 1)} → ${amps(
                  pfcResult.value.currentAfter,
                  1,
                )}`}
              />
            ) : null
          }
        />
      ) : null}
    </Screen>
  );
}
