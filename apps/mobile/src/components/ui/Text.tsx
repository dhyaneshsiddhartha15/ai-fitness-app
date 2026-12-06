import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { useTheme, type TextVariant } from '../../theme';

type Tone = 'default' | 'muted' | 'faint' | 'accent' | 'energy' | 'success' | 'danger' | 'warning' | 'onAccent';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: Tone;
  center?: boolean;
  weight?: 'regular' | 'medium' | 'semi' | 'bold';
}

export function Text({ variant = 'body', tone = 'default', center, weight, style, ...rest }: AppTextProps) {
  const t = useTheme();
  const color: Record<Tone, string> = {
    default: t.colors.text,
    muted: t.colors.textMuted,
    faint: t.colors.textFaint,
    accent: t.colors.accent,
    energy: t.colors.energy,
    success: t.colors.success,
    danger: t.colors.danger,
    warning: t.colors.warning,
    onAccent: t.colors.onAccent,
  };
  const weightStyle: TextStyle | undefined = weight
    ? { fontFamily: { regular: t.fonts.body, medium: t.fonts.bodyMedium, semi: t.fonts.bodySemi, bold: t.fonts.display }[weight] }
    : undefined;
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[t.type[variant], { color: color[tone] }, center && { textAlign: 'center' }, weightStyle, style]}
    />
  );
}
