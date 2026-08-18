export const Colors = {
  textPrimary: '#1d1d1f',
  textSecondary: '#6e6e73',
  textTertiary: '#8a8a8f',
  textLabel: '#a8a8ad',
  textWhite: '#ffffff',
  textWhiteDim: 'rgba(255,255,255,0.72)',

  bgWhite: '#ffffff',
  bgLight: '#e8e8ec',
  bgMuted: 'rgba(0,0,0,0.04)',
  bgCard: '#ffffff',

  darkGradientStart: '#3a3a3d',
  darkGradientEnd: '#0a0a0c',
  pillGradientStart: 'rgba(52,52,56,0.84)',
  pillGradientEnd: 'rgba(10,10,14,0.76)',

  borderLight: 'rgba(0,0,0,0.08)',
  borderMedium: 'rgba(0,0,0,0.12)',
  borderWhite: 'rgba(255,255,255,0.5)',
  borderDark: '#1d1d1f',

  green: '#1d8a5b',
  greenBg: 'rgba(31,138,91,0.1)',
  star: '#c9a23a',

  glassLight: 'rgba(252,252,253,0.82)',
  glassMid: 'rgba(252,252,253,0.62)',
  glassDark: 'rgba(38,38,62,0.74)',
} as const;

export const Radius = {
  xs: 8,
  sm: 12,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 30,
  pill: 999,
  card: 39,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;
