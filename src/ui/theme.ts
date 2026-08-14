import type { TextStyle } from 'react-native';

/**
 * Visual design tokens.
 *
 * Constraints from the brief (§12): the app is used on site, outdoors, with
 * dirty or gloved hands. That drives everything here — large hit targets, high
 * contrast, big type, and colour that carries meaning at a glance rather than
 * decoration.
 */

export const colors = {
  // Dark ground: readable in a roof space, less glare at night, and easier on
  // a phone battery than a white app.
  background: '#0E1116',
  surface: '#171B22',
  surfaceRaised: '#1F242D',
  border: '#2C333F',

  text: '#F2F5F9',
  textMuted: '#9AA5B4',
  textFaint: '#68727F',

  // Australian electrical convention informs the accents: active red, neutral
  // blue-ish, earth green/yellow.
  primary: '#3B82F6',
  primaryDim: '#1D4E8F',

  pass: '#22C55E',
  passDim: '#14532D',
  fail: '#EF4444',
  failDim: '#5B1A1A',
  warn: '#F59E0B',
  warnDim: '#5C3B06',
  info: '#38BDF8',
  infoDim: '#0C4A6E',

  // Reserved for the unverified-data banner so it cannot be confused with a
  // normal warning.
  danger: '#DC2626',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const typography = {
  // Deliberately large. 16 is the minimum that reads reliably in daylight.
  display: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const },
  heading: { fontSize: 18, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  bodyBold: { fontSize: 16, fontWeight: '600' as const },
  label: { fontSize: 14, fontWeight: '600' as const, letterSpacing: 0.3 },
  caption: { fontSize: 13, fontWeight: '400' as const },
  // Tabular figures so columns of numbers line up in the schedule and tables.
  mono: { fontSize: 15, fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>;

/**
 * Minimum interactive target. Apple and Android both recommend 44–48; with
 * gloves, more is better, so nothing tappable in this app is under 56.
 */
export const TOUCH_TARGET = 56;

/** Input fields are taller still — they are the main interaction. */
export const INPUT_HEIGHT = 64;

export const severityColor = {
  info: colors.info,
  warning: colors.warn,
  fail: colors.fail,
} as const;

export const severityBackground = {
  info: colors.infoDim,
  warning: colors.warnDim,
  fail: colors.failDim,
} as const;
