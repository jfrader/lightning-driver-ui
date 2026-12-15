import { expect, test } from '@playwright/test';
import { scanAccessibility } from './accessibility';
import { contrastRatio, parseRgb } from './contrast';
import { isPhone } from './support';
import { installSyntheticApi } from './synthetic-api';

for (const theme of ['dark', 'light']) test(`palette separates focus, selection and groups in ${theme}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(theme => localStorage.setItem('lightning-driver.theme', theme), theme);
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Go to' });
  const input = dialog.getByRole('combobox');
  await expect(input).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  const backdrop = await dialog.evaluate(el => {
    const style = getComputedStyle(el, '::backdrop');
    return { modal: el.matches(':modal'), color: style.backgroundColor };
  });
  expect(backdrop.modal).toBe(true);
  const alpha = parseRgb(backdrop.color)[3];
  expect(alpha).toBeGreaterThan(0);
  expect(alpha).toBeLessThan(1);

  for (const name of ['Open form', 'Go to', 'Switch node']) {
    const heading = dialog.getByRole('group', { name, exact: true }).getByText(name, { exact: true });
    await expect(heading).toBeVisible();
    await expect(heading).toHaveCSS('text-transform', 'none');
  }
  await input.fill('invoices');
  await input.press('ArrowDown');
  const selected = dialog.getByRole('option', { selected: true });
  await expect(selected).toBeInViewport({ ratio: 1 });
  const focus = await input.evaluate(el => {
    const style = getComputedStyle(el);
    return { width: parseFloat(style.outlineWidth), ring: style.outlineColor, surface: style.backgroundColor };
  });
  expect(focus.width).toBeGreaterThanOrEqual(2);
  expect(contrastRatio(parseRgb(focus.ring), parseRgb(focus.surface))).toBeGreaterThanOrEqual(3);
  const marker = await selected.evaluate(el => getComputedStyle(el).boxShadow);
  expect(marker).toContain('inset');
  expect(marker).not.toContain(focus.ring);
  const idle = dialog.getByRole('option', { selected: false }).first();
  await expect(idle).not.toHaveCSS('box-shadow', marker);
  await expect(idle).not.toHaveCSS('background-color', await selected.evaluate(el => getComputedStyle(el).backgroundColor));
  await expect(dialog.getByText('Enter', { exact: true })).toBeVisible({ visible: !isPhone(page) });
  const result = await scanAccessibility(page);
  expect(result.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await input.fill('zzzzzzzz');
  await expect(dialog.getByText('No matching destination')).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByText('Enter', { exact: true })).toBeHidden();
});
