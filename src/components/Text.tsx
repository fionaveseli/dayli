import { Text as RNText, type TextProps } from 'react-native';

import { textStyles, useTheme, type TextVariant } from '../theme';

type Props = TextProps & {
  variant?: TextVariant;
  tone?: 'ink' | 'ink2' | 'muted' | 'faint';
};

/** Page and section titles are headings for VoiceOver and TalkBack, so people can jump between them. */
const HEADINGS: TextVariant[] = ['wordmark', 'h1', 'title', 'h2'];

/** Large text is welcome; past this the layouts stop holding together. Big titles need less room to grow. */
const maxScale = (v: TextVariant) => (v === 'h1' || v === 'wordmark' || v === 'title' ? 1.5 : 2);

export function Text({ variant = 'body', tone = 'ink', style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <RNText
      accessibilityRole={HEADINGS.includes(variant) ? 'header' : undefined}
      maxFontSizeMultiplier={maxScale(variant)}
      {...rest}
      style={[textStyles[variant], { color: colors[tone] }, style]}
    />
  );
}
