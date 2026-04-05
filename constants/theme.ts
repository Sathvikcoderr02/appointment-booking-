/** Aurora / nocturne design tokens */
export const colors = {
  bg: '#070A12',
  bgElevated: '#0E1322',
  surface: 'rgba(255,255,255,0.06)',
  surfaceStrong: 'rgba(255,255,255,0.1)',
  border: 'rgba(255,255,255,0.08)',
  text: '#F4F6FB',
  textMuted: 'rgba(244,246,251,0.62)',
  textDim: 'rgba(244,246,251,0.38)',
  accent: '#7CF0D4',
  accent2: '#B794F6',
  coral: '#FF8B7A',
  danger: '#FF6B7A',
  success: '#5EEAD4',
  gradientA: ['#1a1f35', '#0c1224'] as const,
  gradientB: ['#2DD4BF33', '#A78BFA44', '#FB718533'] as const,
};

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  xxl: 40,
};

export const typography = {
  hero: { fontSize: 34, letterSpacing: -0.8 },
  title: { fontSize: 22, letterSpacing: -0.4 },
  subtitle: { fontSize: 16, letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 22 },
  caption: { fontSize: 12, letterSpacing: 0.2 },
};
