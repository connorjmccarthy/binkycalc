import React, { useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import {
  Button,
  Headline,
  NumberField,
  OptionPicker,
  ResultView,
  Screen,
  Section,
  TextField,
} from '../ui/components';
import { useRepository } from '../store/RepositoryContext';
import { checkCircuit } from '../engine/calc/circuitSchedule';
import { INSTALLATION_METHODS } from '../engine/data/installation';
import { sizesFor } from '../engine/data/conductors';
import { MCB_RATINGS, RCD_RATINGS_MA, minimumEarthSize } from '../engine/data/protection';
import { amps, percent } from '../engine/units';
import type {
  ConductorMaterial,
  InsulationType,
  InstallationMethodId,
  LengthBasis,
  PhaseConfig,
} from '../engine/types';
import type { RootStackScreenProps } from '../navigation/types';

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
const BREAKERS = MCB_RATINGS.map((r) => ({ value: r, label: `${r}` }));
const RCDS = [
  { value: 0, label: 'None' },
  ...RCD_RATINGS_MA.map((r) => ({ value: r, label: `${r} mA` })),
];

export function CircuitEditorScreen({ route, navigation }: RootStackScreenProps<'CircuitEditor'>) {
  const { jobId, circuitId } = route.params;
  const repo = useRepository();

  const [name, setName] = useState('');
  const [loadAmps, setLoadAmps] = useState('10');
  const [phase, setPhase] = useState<PhaseConfig>('single');
  const [voltage, setVoltage] = useState('230');
  const [cableSize, setCableSize] = useState(2.5);
  const [material, setMaterial] = useState<ConductorMaterial>('copper');
  const [insulation, setInsulation] = useState<InsulationType>('V-75');
  const [method, setMethod] = useState<InstallationMethodId>('enclosed-wall');
  const [lengthM, setLengthM] = useState('25');
  const [lengthBasis, setLengthBasis] = useState<LengthBasis>('one-way');
  const [ambientC, setAmbientC] = useState('30');
  const [circuitsInGroup, setCircuitsInGroup] = useState('1');
  const [breaker, setBreaker] = useState(16);
  const [rcd, setRcd] = useState(30);
  const [notes, setNotes] = useState('');
  const [loaded, setLoaded] = useState(circuitId === undefined);

  useEffect(() => {
    if (!circuitId) return;
    repo.getCircuit(circuitId).then((c) => {
      if (!c) return;
      setName(c.name);
      setLoadAmps(String(c.loadAmps));
      setPhase(c.phase);
      setVoltage(String(c.voltage));
      setCableSize(c.cableSizeMm2);
      setMaterial(c.material);
      setInsulation(c.insulation);
      setMethod(c.method);
      setLengthM(String(c.lengthM));
      setLengthBasis(c.lengthBasis);
      setAmbientC(String(c.ambientC));
      setCircuitsInGroup(String(c.circuitsInGroup));
      setBreaker(c.breakerAmps);
      setRcd(c.rcdMa ?? 0);
      setNotes(c.notes ?? '');
      setLoaded(true);
    });
  }, [circuitId, repo]);

  const sizeOptions = useMemo(
    () => sizesFor(material).map((s) => ({ value: s, label: `${s}` })),
    [material],
  );

  const earthSize = minimumEarthSize(cableSize);

  /** Live check — the schedule row updates as the fields change. */
  const check = useMemo(
    () =>
      checkCircuit({
        name: name || 'This circuit',
        loadAmps: Number(loadAmps),
        phase,
        voltage: Number(voltage),
        cableSizeMm2: cableSize,
        material,
        insulation,
        method,
        lengthM: Number(lengthM),
        lengthBasis,
        ambientC: Number(ambientC),
        circuitsInGroup: Number(circuitsInGroup),
        breakerAmps: breaker,
        rcdMa: rcd === 0 ? null : rcd,
        earthSizeMm2: earthSize,
      }),
    [
      name, loadAmps, phase, voltage, cableSize, material, insulation, method,
      lengthM, lengthBasis, ambientC, circuitsInGroup, breaker, rcd, earthSize,
    ],
  );

  async function save() {
    if (name.trim().length === 0) {
      Alert.alert('Name required', 'Give the circuit a name so it can be identified in the schedule.');
      return;
    }
    const payload = {
      jobId,
      name,
      loadAmps: Number(loadAmps),
      phase,
      voltage: Number(voltage),
      cableSizeMm2: cableSize,
      material,
      insulation,
      method,
      lengthM: Number(lengthM),
      lengthBasis,
      ambientC: Number(ambientC),
      circuitsInGroup: Number(circuitsInGroup),
      breakerAmps: breaker,
      rcdMa: rcd === 0 ? null : rcd,
      earthSizeMm2: earthSize,
      notes,
    };
    if (circuitId) await repo.updateCircuit(circuitId, payload);
    else await repo.addCircuit(payload);
    navigation.goBack();
  }

  function confirmDelete() {
    if (!circuitId) return;
    Alert.alert('Delete this circuit?', 'It will be removed from the schedule.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await repo.deleteCircuit(circuitId);
          navigation.goBack();
        },
      },
    ]);
  }

  if (!loaded) return <Screen />;

  return (
    <Screen>
      <Section title="Circuit">
        <TextField label="Name" value={name} onChange={setName} placeholder="Lights — Kitchen" />
        <NumberField label="Design current" value={loadAmps} onChange={setLoadAmps} unit="A" />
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
        <OptionPicker label="Conductor" options={MATERIALS} value={material} onChange={setMaterial} />
        <OptionPicker label="Size (mm²)" options={sizeOptions} value={cableSize} onChange={setCableSize} />
        <OptionPicker label="Insulation" options={INSULATIONS} value={insulation} onChange={setInsulation} />
        <NumberField label="Length" value={lengthM} onChange={setLengthM} unit="m" />
        <OptionPicker label="That length is" options={LENGTH_BASES} value={lengthBasis} onChange={setLengthBasis} />
      </Section>

      <Section title="Installation">
        <OptionPicker label="Method" options={METHODS} value={method} onChange={setMethod} />
        <NumberField label="Ambient temperature" value={ambientC} onChange={setAmbientC} unit="°C" />
        <NumberField label="Circuits in the group" value={circuitsInGroup} onChange={setCircuitsInGroup} />
      </Section>

      <Section title="Protection">
        <OptionPicker label="Breaker (A)" options={BREAKERS} value={breaker} onChange={setBreaker} />
        <OptionPicker label="RCD" options={RCDS} value={rcd} onChange={setRcd} />
      </Section>

      <Section title="Notes">
        <TextField label="Notes" value={notes} onChange={setNotes} multiline placeholder="Optional" />
      </Section>

      <Button title={circuitId ? 'Save changes' : 'Add to schedule'} onPress={save} />
      {circuitId ? <Button title="Delete circuit" onPress={confirmDelete} variant="danger" /> : null}

      <ResultView
        result={check}
        headline={
          check.ok && check.value ? (
            <Headline
              label="Live check"
              value={check.value.overallPass ? 'PASS' : 'FAIL'}
              sub={`Iz ${amps(check.value.deratedCapacity)} · Vd ${percent(
                check.value.voltageDropPercent,
              )}${
                check.value.suggestedSizeMm2
                  ? ` · try ${check.value.suggestedSizeMm2} mm²`
                  : ''
              }`}
              tone={check.value.overallPass ? 'pass' : 'fail'}
            />
          ) : null
        }
      />
    </Screen>
  );
}
