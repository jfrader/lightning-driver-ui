import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

export async function scanAccessibility(page: Page, configure?: (axe: AxeBuilder) => AxeBuilder) {
  // Sample final contrast, not a frame of a fade. Continuous indicators never settle.
  await page.waitForFunction(() => !document.getAnimations().some(animation =>
    (animation.pending || animation.playState === 'running') &&
    Number.isFinite(animation.effect?.getComputedTiming().endTime)
  ));
  const axe = new AxeBuilder({ page });
  return (configure ? configure(axe) : axe).analyze();
}
