import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DarkTheme, type Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RepositoryProvider } from './src/store/RepositoryContext';
import { colors } from './src/ui/theme';
import type { RootStackParamList } from './src/navigation/types';

import { HomeScreen } from './src/screens/HomeScreen';
import { ElectricianModeScreen } from './src/screens/ElectricianModeScreen';
import { MaximumDemandScreen } from './src/screens/MaximumDemandScreen';
import { CableSizeScreen } from './src/screens/CableSizeScreen';
import { VoltageDropScreen } from './src/screens/VoltageDropScreen';
import { DeratingScreen } from './src/screens/DeratingScreen';
import { ConduitFillScreen } from './src/screens/ConduitFillScreen';
import { FaultLoopScreen } from './src/screens/FaultLoopScreen';
import { PowerScreen } from './src/screens/PowerScreen';
import { ReferenceSearchScreen, ReferenceEntryScreen } from './src/screens/ReferenceScreens';
import { TablesScreen } from './src/screens/TablesScreen';
import { DataProvenanceScreen } from './src/screens/DataProvenanceScreen';
import { JobsScreen } from './src/screens/JobsScreen';
import { JobDetailScreen } from './src/screens/JobDetailScreen';
import { CircuitEditorScreen } from './src/screens/CircuitEditorScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <RepositoryProvider>
        <NavigationContainer theme={navTheme}>
          <StatusBar style="light" />
          <Stack.Navigator
            initialRouteName="Home"
            screenOptions={{
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="Home" component={HomeScreen} options={{ headerShown: false }} />
            <Stack.Screen
              name="ElectricianMode"
              component={ElectricianModeScreen}
              options={{ title: 'Electrician Mode' }}
            />
            <Stack.Screen
              name="MaximumDemand"
              component={MaximumDemandScreen}
              options={{ title: 'Maximum Demand' }}
            />
            <Stack.Screen name="CableSize" component={CableSizeScreen} options={{ title: 'Cable Size' }} />
            <Stack.Screen name="VoltageDrop" component={VoltageDropScreen} options={{ title: 'Voltage Drop' }} />
            <Stack.Screen name="Derating" component={DeratingScreen} options={{ title: 'Cable Derating' }} />
            <Stack.Screen name="ConduitFill" component={ConduitFillScreen} options={{ title: 'Conduit Fill' }} />
            <Stack.Screen name="FaultLoop" component={FaultLoopScreen} options={{ title: 'Fault Current' }} />
            <Stack.Screen name="Power" component={PowerScreen} options={{ title: 'Power & Current' }} />
            <Stack.Screen
              name="ReferenceSearch"
              component={ReferenceSearchScreen}
              options={{ title: 'AS/NZS Reference' }}
            />
            <Stack.Screen
              name="ReferenceEntry"
              component={ReferenceEntryScreen}
              options={{ title: 'Reference' }}
            />
            <Stack.Screen name="Tables" component={TablesScreen} options={{ title: 'Cable Tables' }} />
            <Stack.Screen
              name="DataProvenance"
              component={DataProvenanceScreen}
              options={{ title: 'Data Provenance' }}
            />
            <Stack.Screen name="Jobs" component={JobsScreen} options={{ title: 'Jobs' }} />
            <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ title: 'Job' }} />
            <Stack.Screen
              name="CircuitEditor"
              component={CircuitEditorScreen}
              options={{ title: 'Circuit' }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </RepositoryProvider>
    </SafeAreaProvider>
  );
}
