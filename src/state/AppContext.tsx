import React, { createContext, useContext } from 'react';
import { useAppState } from './useAppState';

type AppStateValue = ReturnType<typeof useAppState>;

const AppContext = createContext<AppStateValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const state = useAppState();
  return <AppContext.Provider value={state}>{children}</AppContext.Provider>;
};

export function useApp(): AppStateValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppStateProvider');
  return ctx;
}
