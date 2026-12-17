/**
 * PolyFactory Design System — JS/TS tokens
 *
 * CSS in `theme.css` is the runtime source of truth.
 * This file only exposes values that JavaScript genuinely needs:
 * charts, canvas, meta theme-color, media queries, z-index calculations.
 *
 * Keep in sync with theme.css. If a value changes, update both.
 */

export type Theme = 'light' | 'dark';
export type ThemeMode = 'light' | 'dark' | 'system';

export const STORAGE_KEY = 'pf-theme';

export const themeColor: Record<Theme, string> = {
  light: '#F6F4EF',
  dark: '#0E1014',
};

export const color = {
  light: {
    bg: '#F6F4EF',
    surface: '#FFFFFF',
    surface2: '#FBFAF7',
    surface3: '#F3F1EB',
    sidebar: '#FBFAF7',
    text: '#15181D',
    textSecondary: '#3D434C',
    textMuted: '#5C5650',
    textFaint: '#706860',
    border: '#E7E3DB',
    borderStrong: '#C8C0B3',
    primary: '#C2410C',
    primaryHover: '#9A3412',
    primarySoft: '#FFF0E8',
    onPrimary: '#FFFFFF',
    success: '#0F7B5A',
    successSoft: '#E7F5EF',
    warning: '#B45309',
    warningSoft: '#FEF3C7',
    danger: '#B42318',
    dangerSoft: '#FEECEB',
    info: '#1D4ED8',
    infoSoft: '#EAF0FF',
    violet: '#6D28D9',
    violetSoft: '#F1EBFF',
    adminCyan: '#0E7490',
    adminCyanSoft: '#E6F6FA',
    medalGold: '#B77900',
    medalSilver: '#69717C',
    medalBronze: '#A15C2F',
  },
  dark: {
    bg: '#0E1014',
    surface: '#15181E',
    surface2: '#191D24',
    surface3: '#20252D',
    sidebar: '#12151A',
    text: '#F2F4F7',
    textSecondary: '#C9CED6',
    textMuted: '#A39E96',
    textFaint: '#878179',
    border: '#272C34',
    borderStrong: '#434A56',
    primary: '#FB923C',
    primaryHover: '#FDBA74',
    primarySoft: '#3A1D0D',
    onPrimary: '#1A120B',
    success: '#4ADE80',
    successSoft: '#102A22',
    warning: '#FBBF24',
    warningSoft: '#2E1F0B',
    danger: '#F87171',
    dangerSoft: '#321414',
    info: '#93C5FD',
    infoSoft: '#131F3A',
    violet: '#C4B5FD',
    violetSoft: '#221733',
    adminCyan: '#67E8F9',
    adminCyanSoft: '#0F2933',
    medalGold: '#FBBF24',
    medalSilver: '#9AA1AB',
    medalBronze: '#E08E55',
  },
} as const;

export const chartColors: Record<Theme, readonly string[]> = {
  light: ['#C2410C', '#1D4ED8', '#0F7B5A', '#6D28D9', '#0E7490', '#B45309'],
  dark: ['#FB923C', '#93C5FD', '#4ADE80', '#C4B5FD', '#67E8F9', '#FBBF24'],
};

export const breakpoints = {
  xs: 480,
  sm: 640,
  md: 900,
  lg: 1080,
  xl: 1240,
  '2xl': 1480,
} as const;

export type Breakpoint = keyof typeof breakpoints;

export const media = {
  xs: `(max-width: ${breakpoints.xs - 1}px)`,
  sm: `(min-width: ${breakpoints.sm}px)`,
  md: `(min-width: ${breakpoints.md}px)`,
  lg: `(min-width: ${breakpoints.lg}px)`,
  xl: `(min-width: ${breakpoints.xl}px)`,
  '2xl': `(min-width: ${breakpoints['2xl']}px)`,
} as const;

export const zIndex = {
  sticky: 10,
  topbar: 20,
  sidebar: 30,
  dropdown: 50,
  bottomnav: 60,
  drawer: 80,
  modal: 100,
  command: 110,
  toast: 120,
  tooltip: 130,
} as const;

export const size = {
  sidebar: 264,
  topbar: 64,
  bottomNav: 62,
  contentMax: 1480,
  controlSm: 30,
  controlMd: 36,
  controlLg: 44,
  touchMin: 44,
  iconSm: 15,
  iconMd: 18,
  iconLg: 22,
} as const;

export const radius = {
  xs: 6,
  sm: 8,
  control: 9,
  md: 10,
  lg: 12,
  xl: 16,
  '2xl': 20,
  full: 999,
} as const;

export const duration = {
  fast: 120,
  base: 160,
  slow: 220,
} as const;

export const ease = {
  standard: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

/** Convert a numeric pixel value to a CSS var whose name is known at build time. */
export function token(name: string): string {
  return `var(--pf-${name})`;
}

/** Resolve system preference; safe to call only in the browser. */
export function getSystemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Resolve a stored mode into an effective theme. */
export function resolveTheme(mode: ThemeMode): Theme {
  return mode === 'system' ? getSystemTheme() : mode;
}
