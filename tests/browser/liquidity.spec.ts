import { expect, test } from '@playwright/test';
import { scanAccessibility } from './accessibility';
import { expectNoHorizontalOverflow, tabTo } from './support';
import { fixture, installSyntheticApi } from './synthetic-api';
import { doubleText } from './text-size';

const root = '/nodes/lnd-lab';
const base = `**/api/v1${root}`;

test('share hover and keyboard expose exact operands, excluding spendable, even above safe integer range', async ({ page }) => {
  await installSyntheticApi(page);
  await page.route(`${base}/balances`, route => route.fulfill({ json: {
    ...fixture('balances'),
    onchain_confirmed_sat: '9007199254740993', onchain_unconfirmed_sat: '0', onchain_spendable_sat: '5',
    channel_local_msat: '9007199254740993', channel_remote_msat: '9007199254740993', channel_spendable_msat: '1',
  } }));
  await page.goto(root);
  const chain = page.getByRole('region', { name: 'On-chain', exact: true });
  const lightning = page.getByRole('region', { name: 'Lightning channels' });
  const segment = chain.locator('svg rect').first();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await segment.hover();
  await expect(segment).not.toHaveCSS('transition-duration', '0s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(segment).toHaveCSS('transition-duration', '0s');
  await expect(chain.getByText('Confirmed · 9,007,199,254,740,993 sat · 100.0% of 9,007,199,254,740,993 sat')).toBeVisible();
  await expect(chain.getByText('5 sat', { exact: true })).toBeVisible();
  await page.mouse.move(0, 0);
  const shares = lightning.getByRole('button', { name: 'Shares' });
  await tabTo(page, shares);
  const detail = 'Remote balance · 9,007,199,254,740.993 sat · 50.0% of 18,014,398,509,481.986 sat';
  await expect(lightning.getByText(detail)).toBeVisible();
  await expect(shares).toHaveAccessibleDescription(new RegExp(detail.replaceAll('.', '\\.')));
  await expect(lightning.getByText('0.001 sat', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(lightning.getByText(detail)).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(lightning.getByText(detail)).toBeVisible();
  expect((await scanAccessibility(page, axe => axe.include('[aria-label="Lightning channels"]'))).violations).toEqual([]);
  await doubleText(page);
  await expectNoHorizontalOverflow(page);
  expect(await lightning.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('zero totals and missing amounts stay distinct; channel detail links the reported record', async ({ page }) => {
  await installSyntheticApi(page);
  await page.route(`${base}/balances`, route => route.fulfill({ json: {
    ...fixture('balances'), onchain_confirmed_sat: '0', onchain_unconfirmed_sat: '0',
    channel_local_msat: null, channel_remote_msat: '123',
  } }));
  const channels = fixture('channels_page');
  const channel = { ...channels.items[0], id: 'exact-channel', short_channel_id: '123x1x0',
    capacity_sat: '2', local_msat: '1201', remote_msat: '0', spendable_msat: '987' };
  await page.route(`${base}/channels?*`, route => route.fulfill({ json: { ...channels, items: [channel] } }));
  await page.goto(root);
  const balances = page.getByRole('region', { name: 'Balances', exact: true });
  await expect(balances.getByText('0 sat', { exact: true })).toHaveCount(2);
  await expect(balances.getByRole('region', { name: 'Lightning channels' })).toContainText(/Local balance\s*Not reported/);
  await expect(balances.getByText('0.123 sat')).toBeVisible();
  await expect(balances.getByRole('img')).toHaveCount(0);
  await expect(balances.getByRole('button', { name: 'Shares' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Channel liquidity' }).click();
  const record = page.getByRole('link', { name: '123x1x0' });
  await expect(record).toHaveAttribute('href', `${root}/channels?selected=exact-channel`);
  for (const fact of ['Local balance: 1.201 sat', 'Remote balance: 0 sat', 'Spendable: 0.987 sat',
    'Capacity: 2 sat', 'In-flight: Not reported', 'Receive capacity not reported']) {
    await expect(page.getByText(fact, { exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Shares' }).click();
  await expect(page.getByText('In neither balance · 0.799 sat · 40% of 2 sat')).toBeVisible();
  await doubleText(page);
  await expectNoHorizontalOverflow(page);
  await record.click();
  await expect(page).toHaveURL(`${root}/channels?selected=exact-channel&state=active`);
});
