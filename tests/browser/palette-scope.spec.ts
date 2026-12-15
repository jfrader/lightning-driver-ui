import { expect, test } from '@playwright/test';
import { installSyntheticApi } from './synthetic-api';
import { tabTo } from './support';

test('only an unhandled, unmodified Ctrl/Meta K outside editing opens the palette', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  const opener = page.getByRole('link', { name: 'Skip to content' });
  await tabTo(page, opener);
  const consumed = await opener.evaluate(target => {
    const events: Record<string, KeyboardEventInit> = {
      composing: { isComposing: true }, repeat: { repeat: true }, plain: { ctrlKey: false },
      control: { key: 'Control' }, meta: { key: 'Meta', ctrlKey: false, metaKey: true },
      both: { metaKey: true }, alt: { altKey: true }, shift: { shiftKey: true },
    };
    return Object.entries(events).filter(([, flags]) => !target.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'k', ctrlKey: true, ...flags }),
    )).map(([name]) => name);
  });
  expect(consumed).toEqual([]);
  await page.keyboard.down('Control');
  await opener.evaluate(target => target.addEventListener('keydown', event => event.preventDefault(), { once: true }));
  await page.keyboard.press('k');
  await page.keyboard.up('Control');
  await expect(opener).toBeFocused();
  await expect(page).toHaveURL('/nodes/lnd-lab');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Go to' });
  const input = dialog.getByRole('combobox');
  await expect(input).toBeFocused();
  await input.fill('invoices');
  for (const [key, name] of [['ArrowDown', 'Pay invoice…'], ['ArrowUp', 'Invoices']]) {
    await input.press(key);
    const active = dialog.getByRole('option', { selected: true });
    await expect(active).toHaveAccessibleName(name);
    await expect(active).toHaveAttribute('id', /.+/);
    await expect(input).toHaveAttribute('aria-activedescendant', (await active.getAttribute('id'))!);
  }
  await input.press('Enter');
  await expect(page).toHaveURL('/nodes/lnd-lab/invoices');
  await expect(dialog).toBeHidden();
});

test('editing hosts keep the shortcut, but readonly controls can open and regain focus', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  // Exercise native editing scopes without a form dialog masking the shortcut guard.
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'editing';
    host.innerHTML = `<input><textarea></textarea><select><option>One</option></select>
      <div contenteditable><span tabindex="0">Draft</span></div>
      <div role="textbox" tabindex="0"></div><input readonly><textarea readonly></textarea>`;
    document.body.prepend(host);
  });
  for (const selector of ['input', 'textarea', 'select', 'span', '[role="textbox"]']) {
    const editor = page.locator(`#editing ${selector}`).first();
    await editor.focus();
    expect(await editor.evaluate(target => target.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'k', ctrlKey: true, bubbles: true, cancelable: true,
    }))), selector).toBe(true);
    await expect(editor).toBeFocused();
  }
  for (const selector of ['input', 'textarea']) {
    const readonly = page.locator(`#editing ${selector}[readonly]`);
    await readonly.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Go to' }).getByRole('combobox')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(readonly).toBeFocused();
  }
});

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
