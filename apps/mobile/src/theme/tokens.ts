import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/** 4pt spacing grid. */
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radii = { sm: 10, md: 14, lg: 20, xl: 24, xxl: 28, pill: 999 } as const;

export interface Palette {
  scheme: 'dark' | 'light';
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceStrong: string;
  glass: string;
  glassBorder: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Primary accent gradient: electric violet -> cyan */
  accentFrom: string;
  accentTo: string;
  accent: string;
  /** Secondary accent: warm orange for streaks and calories */
  energy: string;
  energySoft: string;
  success: string;
  warning: string;
  danger: string;
  onAccent: string;
  chartGrid: string;
  overlay: string;
}

export const dark: Palette = {
  scheme: 'dark',
  bg: '#0B0F1A',
  bgElevated: '#111727',
  surface: 'rgba(255,255,255,0.05)',
  surfaceStrong: '#161D30',
  glass: 'rgba(22,29,48,0.55)',
  glassBorder: 'rgba(255,255,255,0.09)',
  border: 'rgba(255,255,255,0.10)',
  text: '#F4F6FB',
  textMuted: '#A5ADC2',
  textFaint: '#6B7489',
  accentFrom: '#7C5CFF',
  accentTo: '#22D3EE',
  accent: '#8F7BFF',
  energy: '#FF8A3D',
  energySoft: 'rgba(255,138,61,0.16)',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
  onAccent: '#FFFFFF',
  chartGrid: 'rgba(255,255,255,0.06)',
  overlay: 'rgba(5,8,15,0.72)',
};

export const light: Palette = {
  scheme: 'light',
  bg: '#F5F6FB',
  bgElevated: '#FFFFFF',
  surface: 'rgba(15,23,42,0.04)',
  surfaceStrong: '#FFFFFF',
  glass: 'rgba(255,255,255,0.72)',
  glassBorder: 'rgba(15,23,42,0.08)',
  border: 'rgba(15,23,42,0.10)',
  text: '#0E1426',
  textMuted: '#4A5470',
  textFaint: '#7A839B',
  accentFrom: '#6A45FF',
  accentTo: '#0EA5C6',
  accent: '#5B3DF5',
  energy: '#EA6A12',
  energySoft: 'rgba(234,106,18,0.12)',
  success: '#059669',
  warning: '#B45309',
  danger: '#DC2626',
  onAccent: '#FFFFFF',
  chartGrid: 'rgba(15,23,42,0.06)',
  overlay: 'rgba(15,23,42,0.45)',
};

export interface FontSet {
  display: string;
  displaySemi: string;
  body: string;
  bodyMedium: string;
  bodySemi: string;
}

/** Outfit (display) + Inter (body). Hindi uses Noto Sans Devanagari, which also covers Latin. */
export const latinFonts: FontSet = {
  display: 'Outfit_700Bold',
  displaySemi: 'Outfit_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
};

export const devanagariFonts: FontSet = {
  display: 'NotoSansDevanagari_700Bold',
  displaySemi: 'NotoSansDevanagari_600SemiBold',
  body: 'NotoSansDevanagari_400Regular',
  bodyMedium: 'NotoSansDevanagari_500Medium',
  bodySemi: 'NotoSansDevanagari_600SemiBold',
};

export type TextVariant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyStrong' | 'label' | 'caption' | 'number';

export function typography(f: FontSet): Record<TextVariant, TextStyle> {
  // Devanagari needs extra line height so matras are not clipped.
  const deva = f === devanagariFonts;
  const lh = (size: number, k = 1.25) => Math.round(size * (deva ? k + 0.25 : k));
  return {
    hero: { fontFamily: f.display, fontSize: 34, lineHeight: lh(34, 1.12), letterSpacing: deva ? 0 : -0.6 },
    h1: { fontFamily: f.display, fontSize: 28, lineHeight: lh(28, 1.15), letterSpacing: deva ? 0 : -0.4 },
    h2: { fontFamily: f.display, fontSize: 22, lineHeight: lh(22, 1.2), letterSpacing: deva ? 0 : -0.2 },
    h3: { fontFamily: f.displaySemi, fontSize: 18, lineHeight: lh(18) },
    body: { fontFamily: f.body, fontSize: 15, lineHeight: lh(15, 1.45) },
    bodyStrong: { fontFamily: f.bodySemi, fontSize: 15, lineHeight: lh(15, 1.45) },
    label: { fontFamily: f.bodyMedium, fontSize: 13, lineHeight: lh(13, 1.35), letterSpacing: deva ? 0 : 0.2 },
    caption: { fontFamily: f.body, fontSize: 12, lineHeight: lh(12, 1.4) },
    number: { fontFamily: latinFonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  };
}

export function shadows(p: Palette): Record<'card' | 'float' | 'glow', ViewStyle> {
  const isDark = p.scheme === 'dark';
  return {
    card: Platform.select<ViewStyle>({
      ios: { shadowColor: '#000', shadowOpacity: isDark ? 0.35 : 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
      default: { elevation: isDark ? 0 : 2 },
    }),
    float: Platform.select<ViewStyle>({
      ios: { shadowColor: '#000', shadowOpacity: isDark ? 0.5 : 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 12 } },
      default: { elevation: 10 },
    }),
    glow: Platform.select<ViewStyle>({
      ios: { shadowColor: p.accentFrom, shadowOpacity: 0.55, shadowRadius: 22, shadowOffset: { width: 0, height: 6 } },
      default: { elevation: 12 },
    }),
  };
}

export const MIN_TOUCH = 44;
