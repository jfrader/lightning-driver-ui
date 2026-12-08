import { expect, test } from '@playwright/test';
import { installSyntheticApi } from './synthetic-api';
import { tabTo } from './support';

test('another modal owns shortcuts, focus and its draft regardless of the event target', async ({ page }) => {
  const requests = await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/invoices/new');
  const dialog = page.getByRole('dialog', { name: 'Create invoice', exact: true });
  const description = dialog.getByRole('textbox', { name: /^Description/ });
  await description.fill('Unsent draft');
  await description.press('Control+k');
  await expect(description).toBeFocused();
  await expect(description).toHaveValue('Unsent draft');
  const close = dialog.getByRole('button', { name: 'Close', exact: true });
  await tabTo(page, close);
  await page.keyboard.press('Meta+k');
  await expect(close).toBeFocused();
  const prevented = await page.evaluate(() => {
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();
  await expect(description).toHaveValue('Unsent draft');
  await expect(page).toHaveURL('/nodes/lnd-lab/invoices/new');
  expect(requests.filter((request) => request.method === 'POST')).toEqual([]);
});

test('an open palette retains its query, focus return and single history entry', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/payments?sort=amount#records');
  await expect(page.getByRole('heading', { name: 'Payments', exact: true })).toBeVisible();
  const opener = page.getByRole('link', { name: 'Skip to content' });
  await tabTo(page, opener);
  const initialHistory = await page.evaluate(() => history.length);
  await page.keyboard.press('Control+k');
  const input = page.getByRole('combobox', { name: 'Go to', exact: true });
  await expect(input).toBeFocused();
  await input.fill('invoices');
  await input.press('Meta+k');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('invoices');
  expect(await page.evaluate(() => history.length)).toBe(initialHistory + 1);
  await page.keyboard.press('Escape');
  await expect(input).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page).toHaveURL('/nodes/lnd-lab/payments?sort=amount#records');
  await page.goForward();
  await expect(input).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
});
