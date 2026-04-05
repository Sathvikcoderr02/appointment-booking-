import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, typography } from '@/constants/theme';

export function HeroText(props: TextProps) {
  return <Text {...props} style={[styles.hero, props.style]} />;
}

export function TitleText(props: TextProps) {
  return <Text {...props} style={[styles.title, props.style]} />;
}

export function BodyText(props: TextProps) {
  return <Text {...props} style={[styles.body, props.style]} />;
}

export function MutedText(props: TextProps) {
  return <Text {...props} style={[styles.muted, props.style]} />;
}

export function CaptionText(props: TextProps) {
  return <Text {...props} style={[styles.caption, props.style]} />;
}

const styles = StyleSheet.create({
  hero: {
    ...typography.hero,
    color: colors.text,
    fontWeight: '700',
  },
  title: {
    ...typography.title,
    color: colors.text,
    fontWeight: '700',
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  caption: {
    ...typography.caption,
    color: colors.textDim,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
});
