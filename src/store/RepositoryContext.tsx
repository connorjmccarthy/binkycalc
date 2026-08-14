import React, { createContext, useContext, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Repository, type StorageAdapter } from './repository';

/**
 * AsyncStorage already matches the StorageAdapter shape; wrapping it keeps the
 * repository free of any React Native import so it stays unit-testable.
 */
const asyncStorageAdapter: StorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};

const RepositoryContext = createContext<Repository | undefined>(undefined);

export function RepositoryProvider({ children }: { children: React.ReactNode }) {
  const repo = useMemo(() => new Repository(asyncStorageAdapter), []);
  return <RepositoryContext.Provider value={repo}>{children}</RepositoryContext.Provider>;
}

export function useRepository(): Repository {
  const repo = useContext(RepositoryContext);
  if (!repo) throw new Error('useRepository must be used inside a RepositoryProvider.');
  return repo;
}
