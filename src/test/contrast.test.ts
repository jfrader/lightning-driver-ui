import { describe, expect, it } from 'vitest';
import { contrastRatio, evaluateContrast, parseRgb } from '../../tests/browser/contrast';

describe('rendered contrast measurements', () => {
  it('measures the WCAG black/white endpoints and identical colors', () => {
    const black = parseRgb('rgb(0, 0, 0)');
    const white = parseRgb('rgb(255, 255, 255)');
    expect(contrastRatio(black, white)).toBe(21);
    expect(contrastRatio(white, black)).toBe(21);
    expect(contrastRatio(black, black)).toBe(1);
  });

  it('composites translucent ancestors and foregrounds before measuring contrast', () => {
    const result = evaluateContrast({
      role: 'translucent text', kind: 'informationalText', foreground: 'rgba(0, 0, 0, 0.5)',
      backgrounds: [['rgba(255, 255, 255, 0.5)', 'rgb(0, 0, 0)']],
    });
    // Half-white on black paints 127.5; half-black text on that paints 63.75.
    expect(result.ratio).toBeCloseTo(2.6175, 3);
    expect(result.minimum).toBe(4.5);
  });
});
