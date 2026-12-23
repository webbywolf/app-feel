import { useColorScheme } from 'react-native';

export type Theme = {
  dark: boolean;
  surface: string;
  text: string;
  textMuted: string;
  line: string;
  accent: string;
  onAccent: string;
  danger: string;
  scrim: string;
};

const light: Theme = {
  dark: false,
  surface: '#FFFFFF',
  text: '#111411',
  textMuted: '#4F5A50',
  line: '#D5DCD5',
  accent: '#1F6B3A',
  onAccent: '#FFFFFF',
  danger: '#B3261E',
  scrim: 'rgba(0,0,0,0.4)',
};

const dark: Theme = {
  dark: true,
  surface: '#000000',
  text: '#F2F5F2',
  textMuted: '#A9B4AA',
  line: '#2C332D',
  accent: '#7BD69A',
  onAccent: '#04210F',
  danger: '#FFB4AB',
  scrim: 'rgba(0,0,0,0.6)',
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Smallest touch target on each side, in points. 48 covers iOS (44) and Android (48). */
export const MIN_TARGET = 48;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
