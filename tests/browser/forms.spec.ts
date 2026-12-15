import { expect, test, type Page } from '@playwright/test';
import { fixture, installSyntheticApi, operation } from './synthetic-api';
import { expectNoHorizontalOverflow } from './support';

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
];

test('a blank send rate reviews the Normal default with its age and no quoted total', async ({ page }) => {
  const requests = await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/onchain/send');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/^Address/).fill('SYNTHETIC_REGTEST_ADDRESS_NOT_SENDABLE');
  await dialog.getByLabel(/^Amount \(sat\)/).fill('10000');
  const rate = dialog.getByLabel(/^Fee rate/);
  await expect(rate).toHaveValue('');
  await expect(rate).toHaveAccessibleDescription(/^Default: Normal 2 sat\/vB\..*Allowed: 1–100 sat\/vB$/);
  await expect(dialog.getByText(/Default: Normal 2 sat\/vB/)).toBeVisible();
  const age = dialog.getByText(/^Observed .* ago$/);
  await expect(age).toBeVisible();
  for (const tier of ['Economy', 'Normal', 'Priority']) {
    const preset = dialog.getByRole('button', { name: new RegExp(`^${tier}`) });
    await expect(preset).toHaveAccessibleDescription(`Fee estimates ${await age.innerText()}`);
  }
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('button', { name: 'Review send' }).click();
  await expect(dialog.getByText('Normal default')).toBeVisible();
  await expect(age).toBeVisible();
  await expect(dialog.getByText('Requested; the final fee can differ')).toBeVisible();
  await expect(dialog.getByRole('term').filter({ hasText: 'Estimated fee' })).toBeVisible();
  await expect(dialog.getByText('200 sat', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Total', { exact: true })).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  expect(requests.map(request => request.body)).toEqual([operation('send_onchain').request]);
});

test('@layout phone flow focus survives a visual-only keyboard resize and late content growth', async ({ page }) => {
  test.skip(page.viewportSize()?.width !== 390);
  await installSyntheticApi(page);
  const cases = [
    ['invoices/new', 'Expiry'],
    ['onchain/send', 'Fee rate'],
    ['channels/new', 'Fee rate'],
    [`channels/${fixture('channels_page').items[0].id}/close`, 'Fee rate'],
    ['peers/new', 'Port'],
    [`operations/${operation('pay_invoice').id}`, 'Pay with passkey'],
  ];
  for (const [path, label] of cases) {
    await page.goto(`/nodes/lnd-lab/${path}`);
    const control = label === 'Pay with passkey'
      ? page.getByRole('button', { name: label })
      : page.getByLabel(new RegExp(`^${label}`)).first();
    await control.focus();
    await expect(control).toBeFocused();
    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Object.defineProperty(viewport, 'height', { configurable: true, value: 360 });
      viewport.dispatchEvent(new Event('resize'));
    });
    const visible = () => control.evaluate(element => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return box.top >= 0 && box.bottom <= window.visualViewport!.height - 12 && element.contains(hit);
    });
    await expect.poll(visible, { message: `Keyboard: ${path}` }).toBe(true);
    await control.evaluate(element => {
      const container = element.closest<HTMLElement>('form, main')!;
      container.style.setProperty('padding-block-start', '16rem');
    });
    await expect.poll(visible, { message: `Growth: ${path}` }).toBe(true);
    await expect(control).toBeFocused();
  }
});

async function expectVisibleConfirmation(page: Page, name: string) {
  const action = page.getByRole('dialog').getByRole('button', { name });
  await action.scrollIntoViewIfNeeded();
  const geometry = await action.evaluate(element => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return { top: box.top, bottom: box.bottom, viewport: innerHeight, hit: hit === element || element.contains(hit) };
  });
  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewport);
  expect(geometry.hit).toBe(true);
}

for (const size of SIZES) {
  test.describe(`at ${size.width}`, () => {
    test.use({ viewport: size });

    test('low-risk: one invoice Create press confirms it and the operation follows without review', async ({ page }) => {
      const requests = await installSyntheticApi(page);
      await page.goto('/nodes/lnd-lab/invoices/new');
      await page.getByLabel(/^Amount \(sat\)/).fill('2500');
      await page.getByRole('textbox', { name: /^Description/ }).fill('Coffee');
      await expectNoHorizontalOverflow(page);
      await page.getByRole('dialog').getByRole('button', { name: 'Create invoice', exact: true }).click();

      await expect(page.getByRole('heading', { name: 'Invoice operation' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Review invoice' })).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
      await expect(page.getByText('Sent to the node. No invoice reported yet.')).toBeVisible();
      expect(requests.map((r) => r.path)).toEqual([
        '/nodes/lnd-lab/operations',
        `/nodes/lnd-lab/operations/${operation('create_invoice').id}/confirm`,
      ]);
      for (const name of ['Create invoice', 'Retry', 'Try again']) {
        await expect(page.getByRole('dialog').getByRole('button', { name })).toHaveCount(0);
      }
    });

    test('sensitive: an on-chain send review needs the passkey step-up before its one confirm', async ({ page }) => {
      const requests = await installSyntheticApi(page);
      await page.goto('/nodes/lnd-lab/onchain/send');
      await page.getByRole('textbox', { name: /^Address/ }).fill('SYNTHETIC_REGTEST_ADDRESS_NOT_SENDABLE');
      await page.getByLabel(/^Amount \(sat\)/).fill('10000');
      await page.getByLabel(/^Fee rate/).fill('2');
      await page.getByRole('button', { name: 'Review send' }).click();

      await expect(page.getByRole('heading', { name: 'Review send' })).toBeVisible();
      await expect(page.getByText('Normal default')).toHaveCount(0);
      await expect(page.getByText('Requested; the final fee can differ')).toBeVisible();
      await expect(page.getByText('Total')).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
      await expectVisibleConfirmation(page, 'Send with passkey');

      await page.keyboard.press('Control+Enter');
      expect(requests.filter((r) => r.path.endsWith('/confirm'))).toEqual([]);
      await page.getByRole('button', { name: 'Send with passkey' }).click();

      await expect(page.getByRole('heading', { name: 'On-chain send operation' })).toBeVisible();
      await expect(page.getByText('Sent to the node. Not yet reported as broadcast.')).toBeVisible();
      const id = operation('send_onchain').id;
      expect(requests.map((r) => r.path)).toEqual([
        '/nodes/lnd-lab/operations',
        `/nodes/lnd-lab/operations/${id}/authorize`,
        `/nodes/lnd-lab/operations/${id}/confirm`,
      ]);
      expect(requests.at(-1)?.body).toEqual({ review_digest: operation('send_onchain').review.digest, authorization_id: '00000000-0000-4000-8000-000000000301' });
      await expect(page.getByRole('button', { name: /passkey|Retry|again/i })).toHaveCount(0);
    });
  });
}
