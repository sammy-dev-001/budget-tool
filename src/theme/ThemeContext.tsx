import React, { createContext, useContext, useState } from 'react';
import { useColorScheme } from 'react-native';
import { Colors } from '../theme';

export const LightThemeColors: typeof Colors = {
  ...Colors,
  bg:           '#f3f4f6',  // light gray
  bgAlt:        '#e5e7eb',  
  surface:      '#ffffff',  // white cards
  surface2:     '#f9fafb',  
  surface3:     '#f3f4f6',  
  border:       '#e5e7eb',
  borderMid:    '#d1d5db',
  
  text:         '#111827',
  textSub:      '#4b5563',
  textMuted:    '#9ca3af',
  textDisabled: '#d1d5db',
  
  accentDim:    'rgba(99,102,241,0.08)',
  accentGlow:   'rgba(99,102,241,0.15)',
  
  incomeDim:    'rgba(16,217,126,0.08)',
  incomeGlow:   'rgba(16,217,126,0.15)',
  
  expenseDim:   'rgba(255,107,107,0.08)',
  expenseGlow:  'rgba(255,107,107,0.15)',
};

export const DarkThemeColors: typeof Colors = {
  ...Colors,
};

interface ThemeContextType {
  colors: typeof Colors;
  isDark: boolean;
  setScheme: (scheme: 'light' | 'dark' | 'system') => void;
}

const ThemeContext = createContext<ThemeContextType>({
  colors: DarkThemeColors,
  isDark: true,
  setScheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();
  const [scheme, setScheme] = useState<'light' | 'dark' | 'system'>('system');

  const isDark = scheme === 'system' 
    ? systemColorScheme === 'dark' || systemColorScheme == null
    : scheme === 'dark';

  const colors = isDark ? DarkThemeColors : LightThemeColors;

  return (
    <ThemeContext.Provider value={{ colors, isDark, setScheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
