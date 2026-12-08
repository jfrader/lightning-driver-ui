import { describe, expect, it } from 'vitest';
import { THEME_TOKENS } from './palette';

describe.each(['dark', 'light'] as const)('%s semantic palette', name => {
  it('supplies the complete app-owned surface, border and readable text ladders', () => {
    const { color } = THEME_TOKENS[name];
    expect(color).toBeDefined();
    if (!color) throw new Error('Missing theme colors');
    for (const role of [
      'bg', 'bgSoft', 'surface', 'surfaceRaised', 'surfaceHover', 'surfaceInset',
      'borderSubtle', 'border', 'borderStrong', 'borderControl',
      'text', 'textMuted', 'textSubtle', 'focusRing',
    ] as const) expect(color[role], role).toBeTruthy();
    expect(new Set([color.text, color.textMuted, color.textSubtle]).size).toBe(3);
  });

  it('keeps keyboard focus independent of amber selection and links', () => {
    const { color } = THEME_TOKENS[name];
    if (!color) throw new Error('Missing theme colors');
    expect(color.focusRing).not.toBe(color.accentText);
    expect(color.focusRing).not.toBe(color.accent);
    expect(color.focusRing).not.toBe(color.accentBorder);
  });

  it('keeps warning distinct from links, selection and danger', () => {
    const { color } = THEME_TOKENS[name];
    if (!color) throw new Error('Missing theme colors');
    for (const role of ['accent', 'accentText', 'danger', 'dangerText'] as const) {
      expect(color.warning).not.toBe(color[role]);
    }
  });
});
