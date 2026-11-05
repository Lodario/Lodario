'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { usePersistedState } from '@/lib/usePersistedState';

type CoachTheme = 'light' | 'dark';
interface CoachThemeContextValue {
  theme: CoachTheme;
  setTheme: (theme: CoachTheme) => void;
}
const CoachThemeContext = createContext<CoachThemeContextValue | null>(null);

export function CoachThemeProvider({ children }: { children: ReactNode }) {
  const [savedTheme, setTheme] = usePersistedState<CoachTheme>('lodario:coach:appearance', 'light', { storage: 'local' });
  const theme = savedTheme === 'dark' ? 'dark' : 'light';

  return (
    <CoachThemeContext.Provider value={{ theme, setTheme }}>
      <div className={[theme === 'light' ? 'coach-neutral-inversion' : '', 'min-h-screen bg-[var(--background)]'].join(' ')} data-coach-theme={theme}>
        {children}
      </div>
    </CoachThemeContext.Provider>
  );
}

export function useCoachTheme() {
  const context = useContext(CoachThemeContext);
  if (!context) throw new Error('useCoachTheme requires CoachThemeProvider');
  return context;
}
