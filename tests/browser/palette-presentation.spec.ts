import { expect, test, type Locator, type Page } from '@playwright/test';
import { scanAccessibility } from './accessibility';
import { contrastRatio, parseRgb } from './contrast';
import { isPhone } from './support';
import { fixture, installSyntheticApi } from './synthetic-api';
import { doubleText } from './text-size';

async function checkAccessibility(page: Page) {
  const result = await scanAccessibility(page);
  expect(result.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
}

test('@layout enlarged search prompt and both list ends fit above the phone keyboard', async ({ page }) => {
  test.skip(!isPhone(page), 'narrow phone with the keyboard open');
  await page.setViewportSize({ width: 320, height: 390 });
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Go to' });
  const input = dialog.getByRole('combobox');
  await expect(input).toBeFocused();
  await page.evaluate(() => document.fonts.ready);
  await doubleText(page);
  const prompt = await input.evaluate((element: HTMLInputElement) => {
    const style = getComputedStyle(element, '::placeholder');
    const field = getComputedStyle(element);
    const canvas = document.createElement('canvas').getContext('2d')!;
    canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return {
      width: canvas.measureText(element.placeholder).width,
      available: element.clientWidth - parseFloat(field.paddingLeft) - parseFloat(field.paddingRight),
    };
  });
  expect(prompt.width).toBeGreaterThan(0);
  expect(prompt.width).toBeLessThanOrEqual(prompt.available);
  for (const [key, name] of [['End', 'All nodes'], ['Home', 'Pay invoice…']]) {
    await input.press(key);
    await expect(dialog.getByRole('option', { selected: true, name })).toBeInViewport({ ratio: 1 });
    await expect(input).toBeInViewport({ ratio: 1 });
  }
});

for (const theme of ['dark', 'light']) test(`palette separates focus, selection and groups in ${theme}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(theme => localStorage.setItem('lightning-driver.theme', theme), theme);
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  await page.evaluate(() => {
    for (const event of ['animationstart', 'transitionrun']) {
      document.addEventListener(event, ({ target }) => {
        if (target instanceof Element && target.closest('dialog')) document.body.dataset.paletteMotion = event;
      }, true);
    }
  });
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Go to' });
  const input = dialog.getByRole('combobox');
  await expect(input).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  const options = dialog.getByRole('option', { disabled: false });
  async function tabTo(key: 'Tab' | 'Shift+Tab', target: Locator) {
    await page.keyboard.press(key);
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    expect(await dialog.evaluate(el => {
      const active = document.activeElement;
      if (!document.hasFocus() || !el.contains(active) || !active?.matches(':focus-visible')) return false;
      const style = getComputedStyle(active);
      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0 && style.outlineColor !== 'transparent';
    })).toBe(true);
  }
  await expect(options.first()).toBeVisible();
  await tabTo('Tab', options.first());
  await tabTo('Tab', options.nth(1));
  await tabTo('Shift+Tab', options.first());
  await tabTo('Shift+Tab', input);
  await tabTo('Shift+Tab', options.last());
  await tabTo('Tab', input);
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
  await tabTo('Tab', options.first());
  await tabTo('Shift+Tab', input);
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
  await checkAccessibility(page);
  await input.fill('zzzzzzzz');
  await expect(dialog.getByText('No matching destination')).toBeInViewport({ ratio: 1 });
  await tabTo('Tab', input);
  await tabTo('Shift+Tab', input);
  await expect(dialog.getByText('Enter', { exact: true })).toBeHidden();
  await checkAccessibility(page);
  await expect(page.locator('body')).not.toHaveAttribute('data-palette-motion');
});

for (const theme of ['dark', 'light']) test(`@layout read-only peer explains the block in ${theme}`, async ({ page }) => {
  await page.addInitScript(theme => localStorage.setItem('lightning-driver.theme', theme), theme);
  const requests = await installSyntheticApi(page);
  const node = { ...fixture('node_lnd'), read_only: true };
  await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: node }));
  const { pubkey } = fixture('peers_page').items[0];
  await page.goto(`/nodes/lnd-lab/peers?selected=${pubkey}`);
  await expect(page.getByRole('complementary', { name: 'Selected peer' })).toContainText('Connected');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Go to' });
  const input = dialog.getByRole('combobox');
  await input.fill(pubkey);
  const blocked = dialog.getByRole('option', { name: /Disconnect peer .*This node is read-only\./ });
  await expect(blocked).toBeDisabled();
  await expect(blocked).toContainText('This node is read-only.');
  await page.evaluate(() => document.fonts.ready);
  await doubleText(page);
  await expect(blocked).toBeInViewport({ ratio: 1 });
  expect(await blocked.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
  await input.press('Enter');
  await expect(input).toBeFocused();
  await expect(blocked).toBeVisible();
  await checkAccessibility(page);
  expect(requests).toEqual([]);
});
