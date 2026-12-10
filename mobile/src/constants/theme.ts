export type ThemeMode = 'dark' | 'light';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  inputBackground: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  accentOnPrimary: string;
  accentSoft: string;
  accentGlow: string;
  barbellPrimary: string;
  barbellSecondary: string;
  brandLeft: string;
  brandRight: string;
  brandDivider: string;
  toggleTrack: string;
  toggleBorder: string;
  toggleKnob: string;
  toggleKnobIcon: string;
  toggleInactiveIcon: string;
  tabBarBackground: string;
  tabBarBorder: string;
  tabInactive: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  modalBackdrop: string;
  flagTrRed: string;
  flagWhite: string;
  flagGbBlue: string;
  flagGbRed: string;
}

const FLAG_COLORS = {
  flagTrRed: '#E30A17',
  flagWhite: '#FFFFFF',
  flagGbBlue: '#012169',
  flagGbRed: '#C8102E',
} as const;

export const DARK_THEME: ThemeColors = {
  background: '#0B0B0D',
  surface: '#141418',
  surfaceElevated: '#1C1C22',
  inputBackground: '#101014',
  border: '#272730',
  borderSubtle: '#1C1C23',
  textPrimary: '#F7F7F9',
  textSecondary: '#A0A0AC',
  textMuted: '#6E6E7A',
  accent: '#FFD600',
  accentText: '#FFD600',
  accentOnPrimary: '#0B0B0D',
  accentSoft: 'rgba(255, 214, 0, 0.14)',
  accentGlow: '#FFD600',
  barbellPrimary: '#FFD600',
  barbellSecondary: '#FFFFFF',
  brandLeft: '#FFFFFF',
  brandRight: '#FFD600',
  brandDivider: 'rgba(255, 214, 0, 0.35)',
  toggleTrack: '#17171C',
  toggleBorder: '#2C2C36',
  toggleKnob: '#FFFFFF',
  toggleKnobIcon: '#121216',
  toggleInactiveIcon: '#80808E',
  tabBarBackground: '#101014',
  tabBarBorder: '#22222B',
  tabInactive: '#767684',
  danger: '#FF5252',
  dangerSoft: 'rgba(255, 82, 82, 0.14)',
  success: '#2ECC71',
  successSoft: 'rgba(46, 204, 113, 0.14)',
  modalBackdrop: 'rgba(0, 0, 0, 0.74)',
  ...FLAG_COLORS,
};

export const LIGHT_THEME: ThemeColors = {
  background: '#F4F4F7',
  surface: '#FFFFFF',
  surfaceElevated: '#EBEBF0',
  inputBackground: '#F7F7FA',
  border: '#DFDFE7',
  borderSubtle: '#ECECF2',
  textPrimary: '#111114',
  textSecondary: '#5B5B68',
  textMuted: '#888896',
  accent: '#FFD600',
  accentText: '#9E7F00',
  accentOnPrimary: '#0B0B0D',
  accentSoft: 'rgba(255, 214, 0, 0.22)',
  accentGlow: '#E0B800',
  barbellPrimary: '#E5BC00',
  barbellSecondary: '#16161B',
  brandLeft: '#111114',
  brandRight: '#C49F00',
  brandDivider: 'rgba(196, 159, 0, 0.4)',
  toggleTrack: '#E6E6ED',
  toggleBorder: '#CFCFD9',
  toggleKnob: '#16161B',
  toggleKnobIcon: '#FFD600',
  toggleInactiveIcon: '#7A7A88',
  tabBarBackground: '#FFFFFF',
  tabBarBorder: '#E4E4EC',
  tabInactive: '#8A8A98',
  danger: '#D93025',
  dangerSoft: 'rgba(217, 48, 37, 0.10)',
  success: '#1E8E3E',
  successSoft: 'rgba(30, 142, 62, 0.10)',
  modalBackdrop: 'rgba(11, 11, 13, 0.45)',
  ...FLAG_COLORS,
};

export const THEMES: Record<ThemeMode, ThemeColors> = {
  dark: DARK_THEME,
  light: LIGHT_THEME,
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;
