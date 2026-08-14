import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Home: undefined;
  ElectricianMode: undefined;
  MaximumDemand: undefined;
  CableSize: undefined;
  VoltageDrop: undefined;
  Derating: undefined;
  ConduitFill: undefined;
  FaultLoop: undefined;
  Power: undefined;
  ReferenceSearch: undefined;
  ReferenceEntry: { id: string };
  Tables: undefined;
  DataProvenance: undefined;
  Jobs: undefined;
  JobDetail: { jobId: string };
  CircuitEditor: { jobId: string; circuitId?: string };
};

export type RootStackScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
