import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSettings } from '../store/settings';
import {
  dark,
  devanagariFonts,
  latinFonts,
  light,
  radii,
  shadows,
  spacing,
  typography,
  type FontSet,
  type Palette,
  type TextVariant,
} from './tokens';
import type { TextStyle, ViewStyle } from 'react-native';

export interface Theme {
  colors: Palette;
  spacing: typeof spacing;
  radii: typeof radii;
  fonts: FontSet;
  type: Record<TextVariant, TextStyle>;
  shadow: Record<'card' | 'float' | 'glow', ViewStyle>;
  reduceMotion: boolean;
  isDark: boolean;
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const themeMode = useSettings((s) => s.themeMode);
  const language = useSettings((s) => s.language);
  const motion = useSettings((s) => s.motion);
  const systemReduced = useReducedMotion();

  const value = useMemo<Theme>(() => {
    const scheme = themeMode === 'system' ? (system === 'light' ? 'light' : 'dark') : themeMode;
    const colors = scheme === 'light' ? light : dark;
    const fonts = language === 'hi' ? devanagariFonts : latinFonts;
    const reduceMotion = motion === 'reduced' || (motion === 'system' && systemReduced);
    return {
      colors,
      spacing,
      radii,
      fonts,
      type: typography(fonts),
      shadow: shadows(colors),
      reduceMotion,
      isDark: scheme === 'dark',
    };
  }, [themeMode, system, language, motion, systemReduced]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme must be used inside ThemeProvider');
  return t;
}

export * from './tokens';
