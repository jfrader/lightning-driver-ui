import { expect, test } from '@playwright/test';
import { fixture, installSyntheticApi, operation, UNRESOLVED_OPERATION_ID } from './synthetic-api';
import { doubleText } from './text-size';
import AxeBuilder from '@axe-core/playwright';

const root = '/nodes/lnd-lab';
const cases = [
  { width: 320, path: `${root}/operations/${UNRESOLVED_OPERATION_ID}` },
  { width: 320, path: `${root}/channels?selected=${fixture('channels_page').items[0].id}` },
  { width: 1440, path: `${root}/payments?selected=${fixture('payments_page').items[0].payment_hash}` },
  { width: 1440, path: `${root}/onchain?selected=${fixture('transactions_page').items[0].txid}` },
  { width: 1440, path: `${root}/peers?selected=${fixture('peers_page').items[0].pubkey}` },
  { width: 390, path: `${root}/onchain/send` },
  ...(['send_onchain', 'open_channel', 'close_channel', 'new_address', 'connect_peer', 'create_invoice', 'pay_invoice'] as const).map(kind => ({ width: 320, path: `${root}/operations/${operation(kind).id}` })),
  ...['onchain/receive', 'peers/new', 'channels/new'].map(path => ({ width: 320, path: `${root}/${path}` })),
];

test('@layout read-only actions retain complete labels and adjacent reasons at enlarged text size', async ({ page }) => {
  const mutations = await installSyntheticApi(page);
  const node = { ...fixture('node_lnd'), read_only: true };
  await page.route(/\/api\/v1\/nodes(?:\/lnd-lab)?$/, route => route.fulfill({
    json: route.request().url().endsWith('/nodes')
      ? { ...fixture('nodes_page'), items: [node], next_cursor: null, truncated: false }
      : node,
  }));
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const path of [root, `${root}/peers?selected=${fixture('peers_page').items[0].pubkey}`]) {
      await page.goto(path);
      if (path === root) await page.getByRole('button', { name: 'More actions' }).click();
      const actions = page.getByRole('button', { name: /^(Pay invoice|Create invoice|New address|Send on-chain|Open channel|Connect peer|Disconnect peer)$/ });
      await expect(actions).toHaveCount(path === root ? 5 : 3);
      await page.evaluate(() => document.fonts.ready);
      await doubleText(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      for (const action of await actions.all()) {
        await expect(action).toBeDisabled();
        await expect(action).toHaveAccessibleDescription('This node is read-only.');
        await action.scrollIntoViewIfNeeded();
        const fits = await action.evaluate(element => {
          const box = element.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          return text.left >= box.left - 1 && text.right <= box.right + 1 && text.top >= box.top - 1 && text.bottom <= box.bottom + 1;
        });
        expect(fits, `${width} ${path}: ${await action.textContent()}`).toBe(true);
      }
    }
  }
  expect(mutations.filter(request => request.method === 'POST' && request.path.endsWith('/operations'))).toEqual([]);
});

test('row links retain their visible label in the accessible name at normal and enlarged text sizes', async ({ page }) => {
  test.setTimeout(120_000);
  await installSyntheticApi(page);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const resource of ['payments', 'peers']) {
      for (const enlarged of [false, true]) {
        await page.goto(`${root}/${resource}`);
        const links = page.locator('a[data-row-primary]');
        await expect(links.first()).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        if (enlarged) await doubleText(page);
        for (const link of await links.all()) {
          await expect(link).not.toHaveAttribute('aria-label');
          const name = await link.evaluate(element => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');
          await expect(link).toHaveAccessibleName(name);
        }
        const result = await new AxeBuilder({ page }).analyze();
        expect.soft(result.violations.filter(item => item.impact === 'serious' || item.impact === 'critical'), `${resource} ${width} ${enlarged ? '200%' : '100%'}`).toEqual([]);
      }
    }
  }
});

test('channel close keeps accessible destructive-action contrast in both themes', async ({ page }) => {
  await installSyntheticApi(page);
  const path = `${root}/channels/${fixture('channels_page').items[0].id}/close`;
  for (const theme of ['dark', 'light']) {
    await page.addInitScript(value => localStorage.setItem('lightning-driver.theme', value), theme);
    await page.goto(path);
    const review = page.getByRole('button', { name: 'Review close', exact: true });
    await expect(review).toBeVisible();
    for (const hover of [false, true]) {
      if (hover) await review.hover();
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect.soft(result.violations.filter(item => item.impact === 'serious' || item.impact === 'critical'), `${theme}, hover ${hover}`).toEqual([]);
    }
  }
});

for (const locale of ['en-US', 'de-DE']) test.describe(locale, () => {
  test.use({ locale });
  test('@layout enlarged Lightning details and fee choices stay inside the workspace', async ({ page }) => {
    // Thirteen paths at 200% text: 14-20 s warm and over the 30 s default under parallel load.
    test.slow();
    await installSyntheticApi(page);
    for (const { width, path } of cases) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await page.waitForLoadState('networkidle');
      if (!path.includes('?selected=') && !path.includes('/operations/')) {
        await expect(page.getByRole('dialog').getByRole('button', { name: /^(Review |Create address$)/ })).toBeVisible();
      }
      await page.evaluate(() => document.fonts.ready);
      await doubleText(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect.soft(overflow, `${locale} ${width} ${path}`).toBeLessThanOrEqual(1);
      for (const action of await page.getByRole('main').or(page.getByRole('dialog')).getByRole('button', { name: /^(Review |Create address$|Economy |Normal |Priority )/ }).all()) {
        const fits = await action.evaluate(element => {
          const box = element.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          return text.left >= box.left - 1 && text.right <= box.right + 1 && text.top >= box.top - 1 && text.bottom <= box.bottom + 1;
        });
        expect.soft(fits, `${locale} ${width} ${path}: ${await action.textContent()}`).toBe(true);
      }
    }
  });
});
