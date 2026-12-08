import { createTheme, type JfraderTheme, type ThemeName, type ThemeTokens } from '@jfrader/ui';

/**
 * App-owned workbench roles. Link/selection amber and status-only warning orange stay distinct;
 * money uses neutral text. Focus is independent of the selection edge.
 */
export const APP_PALETTE = {
  dark: {
    bg: '#0e0d0b',
    bgSoft: '#12110e',
    surface: '#151411',
    surfaceRaised: '#1a1915',
    surfaceHover: '#211f1a',
    surfaceInset: '#0a0908',
    border: '#2d2a25',
    borderSubtle: '#22201c',
    borderStrong: '#454037',
    borderControl: '#948a78',
    text: '#efebe3',
    textMuted: '#b5aea1',
    textSubtle: '#aea799',
    focusRing: '#b6caff',
    accent: '#e8a33a',
    accentHover: '#f2bb63',
    accentContrast: '#1a1104',
    accentText: '#f0b45a',
    accentSoft: 'rgb(232 163 58 / .13)',
    accentSoftHover: 'rgb(232 163 58 / .2)',
    accentBorder: 'rgb(232 163 58 / .45)',
    warning: '#efa56f',
    warningSoft: 'rgb(239 165 111 / .12)',
    success: '#7cc489',
    successSoft: 'rgb(124 196 137 / .12)',
    info: '#9cb6ee',
    infoSoft: 'rgb(156 182 238 / .12)',
    danger: '#c7404c',
    dangerHover: '#b3202f',
    dangerText: '#ff8791',
    dangerContrast: '#ffffff',
    dangerSoft: 'rgb(255 135 145 / .1)',
    dangerSoftHover: 'rgb(255 135 145 / .16)',
    dangerBorder: 'rgb(255 135 145 / .45)',
    scrim: 'rgb(6 5 4 / .72)',
  },
  light: {
    bg: '#f7f5f1',
    bgSoft: '#f1eee8',
    surface: '#fffdf9',
    surfaceRaised: '#ffffff',
    surfaceHover: '#eeeae2',
    surfaceInset: '#eae5db',
    border: '#dbd4c7',
    borderSubtle: '#e7e1d6',
    borderStrong: '#b3a997',
    borderControl: '#766c5c',
    text: '#1b1712',
    textMuted: '#5b5345',
    textSubtle: '#5e5649',
    focusRing: '#294b93',
    accent: '#975700',
    accentHover: '#7c4700',
    accentContrast: '#ffffff',
    accentText: '#804900',
    accentSoft: 'rgb(151 87 0 / .1)',
    accentSoftHover: 'rgb(151 87 0 / .16)',
    accentBorder: 'rgb(151 87 0 / .4)',
    warning: '#803d18',
    warningSoft: 'rgb(128 61 24 / .09)',
    success: '#206239',
    successSoft: 'rgb(45 122 72 / .1)',
    info: '#2e5195',
    infoSoft: 'rgb(58 95 174 / .1)',
    danger: '#b3202f',
    dangerHover: '#9c1a28',
    dangerText: '#ab1e2c',
    dangerContrast: '#ffffff',
    dangerSoft: 'rgb(171 30 44 / .08)',
    dangerSoftHover: 'rgb(171 30 44 / .13)',
    dangerBorder: 'rgb(171 30 44 / .4)',
    scrim: 'rgb(27 23 18 / .45)',
  },
} as const satisfies Record<ThemeName, Partial<Record<keyof JfraderTheme['color'], string>>>;

const SHAPE = {
  radius: { sm: '3px', md: '4px', lg: '6px', xl: '6px', full: '4px' },
  font: {
    sans: 'var(--app-font-sans)',
    mono: 'var(--app-font-mono)',
  },
};

function buildTokens(name: ThemeName): ThemeTokens {
  const color = APP_PALETTE[name];
  return createTheme({ base: name, accent: color.accent, tokens: { ...SHAPE, color } });
}

/** `ThemeRoot` token maps, built once per theme. */
export const THEME_TOKENS: Record<ThemeName, ThemeTokens> = { dark: buildTokens('dark'), light: buildTokens('light') };
