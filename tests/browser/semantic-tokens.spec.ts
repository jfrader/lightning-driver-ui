import { expect, test } from '@playwright/test';
import { installSyntheticApi } from './synthetic-api';
import { doubleText } from './text-size';
import { evaluateContrast, readContrastSamples } from './contrast';

const surfaces = ['bg', 'bg-soft', 'surface', 'surface-raised', 'surface-hover', 'surface-inset'];
const overlays = ['', 'accent-soft', 'accent-soft-hover', 'success-soft', 'warning-soft', 'info-soft', 'danger-soft', 'danger-soft-hover'];
const textRoles = ['text', 'text-muted', 'text-subtle', 'accent-text', 'success', 'warning', 'info', 'danger-text'];
const statuses = { success: 'Succeeded', warning: 'Pending', info: 'In progress', danger: 'Failed', unknown: 'Unknown' };

for (const locale of ['en-US', 'de-DE']) test.describe(locale, () => {
  test.use({ locale });
  for (const theme of ['dark', 'light']) test(`semantic roles remain readable and distinguishable in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(theme => localStorage.setItem('lightning-driver.theme', theme), theme);
    await installSyntheticApi(page);
    await page.goto('/nodes/lnd-lab/payments');
    const heading = page.getByRole('heading', { name: 'Payments', exact: true });
    await expect(heading).toBeVisible();
    const action = page.getByRole('button', { name: 'Pay invoice', exact: true });
    await action.focus();
    await expect(action).toHaveCSS('outline-width', '2px');
    await expect(action).toHaveCSS('outline-offset', '2px');
    await expect(action).toHaveCSS('outline-style', 'solid');
    // Exercise the existing painted theme seam, not a second CSS-variable implementation.
    await heading.evaluate((element, { surfaces, overlays, textRoles, statuses }) => {
      // Keep the probes under the theme owner, outside responsive shell branches.
      let root = element;
      while (root.parentElement && root.parentElement.id !== 'root') root = root.parentElement;
      const fixture = document.createElement('section');
      fixture.id = 'semantic-probes';
      fixture.setAttribute('aria-label', 'Semantic roles');
      for (const surface of surfaces) {
        const base = document.createElement('div');
        base.style.background = `var(--ui-color-${surface})`;
        base.style.padding = '8px';
        for (const overlay of overlays) {
          const layer = document.createElement('div');
          if (overlay) layer.style.background = `var(--ui-color-${overlay})`;
          for (const role of textRoles) {
            const text = document.createElement('span');
            text.dataset.contrast = `${surface}/${overlay || 'plain'}/${role}`;
            text.style.color = `var(--ui-color-${role})`;
            text.textContent = `${role} `;
            layer.append(text);
          }
          const control = document.createElement('button');
          control.className = 'app-focus';
          control.textContent = surface;
          control.style.cssText = 'color:var(--ui-color-text);background:var(--ui-color-surface);border:1px solid var(--ui-color-border-control);padding:12px';
          control.dataset.control = overlay ? `${surface}/${overlay}` : surface;
          layer.append(control);
          base.append(layer);
        }
        fixture.append(base);
      }
      for (const [tone, label] of Object.entries(statuses)) {
        const status = document.createElement('span');
        status.dataset.appStatus = tone;
        const marker = document.createElement('span');
        marker.dataset.statusMarker = '';
        marker.setAttribute('aria-hidden', 'true');
        if (tone === 'danger') marker.textContent = '×';
        status.append(marker, label);
        fixture.append(status);
      }
      root.prepend(fixture);
    }, { surfaces, overlays, textRoles, statuses });

    for (const [width, enlarged] of [[390, false], [1440, false], [390, true], [1440, true]] as const) {
      await page.setViewportSize({ width, height: 1000 });
      await heading.evaluate(element => element.setAttribute('data-contrast', 'painted-heading/text'));
      if (width === 390 && enlarged) await doubleText(page);
      await expect(page.locator('#semantic-probes [data-contrast]')).toHaveCount(surfaces.length * overlays.length * textRoles.length);
      const samples = await page.locator('[data-contrast], [data-control]').evaluateAll(readContrastSamples);
      const results = samples.map(evaluateContrast);
      await test.info().attach(`contrast-${width}-${enlarged ? '200' : '100'}`, { body: JSON.stringify(results), contentType: 'application/json' });
      for (const result of results) expect(result.ratio, `${theme}/${width}/${result.role}`).toBeGreaterThanOrEqual(result.minimum);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    }

    for (const [tone, label] of Object.entries(statuses)) {
      const status = page.locator(`[data-app-status="${tone}"]`);
      await expect(status).toHaveText(tone === 'danger' ? `×${label}` : label);
      const marker = status.locator('[data-status-marker]');
      await expect(marker).toHaveAttribute('aria-hidden', 'true');
      await expect(marker).toHaveCSS('animation-name', 'none');
      if (tone === 'success' || tone === 'info') await expect(marker).toHaveCSS('border-radius', '50%');
      if (tone === 'warning') await expect(marker).toHaveCSS('transform', 'matrix(0.707107, 0.707107, -0.707107, 0.707107, 0, 0)');
      if (tone === 'unknown') await expect(marker).toHaveCSS('border-top-style', 'solid');
    }
    const warningMarker = page.locator('[data-app-status="warning"] [data-status-marker]');
    const markerSize = await warningMarker.evaluate(element => ({ width: element.clientWidth, height: element.clientHeight }));
    await warningMarker.evaluate(element => element.removeAttribute('aria-hidden'));
    expect(await warningMarker.evaluate(element => ({ width: element.clientWidth, height: element.clientHeight }))).toEqual(markerSize);
    await warningMarker.evaluate(element => element.setAttribute('aria-hidden', 'true'));
    const focus = page.locator('[data-control="surface"]');
    await focus.focus();
    await expect(focus).toHaveCSS('outline-style', 'solid');
    await expect(focus).toHaveCSS('outline-width', '2px');
    await expect(focus).toHaveCSS('outline-offset', '2px');
    await expect(focus).toHaveCSS('transition-duration', '0s');
    await page.emulateMedia({ forcedColors: 'active' });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await focus.focus();
      await expect(focus).toHaveCSS('outline-style', 'solid');
      await expect(focus).toHaveCSS('forced-color-adjust', 'auto');
      for (const tone of Object.keys(statuses)) {
        const marker = page.locator(`[data-app-status="${tone}"] [data-status-marker]`);
        await expect(marker).toHaveCSS('forced-color-adjust', 'auto');
        if (tone === 'success') {
          const paint = await marker.evaluate(element => {
            const style = getComputedStyle(element);
            return { border: style.borderTopColor, text: style.color, width: parseFloat(style.borderTopWidth) };
          });
          expect(paint.width).toBeGreaterThan(0);
          expect(paint.border).toBe(paint.text);
        }
      }
    }
  });
});
