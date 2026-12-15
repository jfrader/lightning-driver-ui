import { expect, test } from '@playwright/test';
import { scanAccessibility } from './accessibility';
import { expectNoHorizontalOverflow } from './support';
import { doubleText } from './text-size';
import { FIXTURE_NOW, fixture, installSyntheticApi, operation, UNRESOLVED_OPERATION_ID } from './synthetic-api';

const root = '/nodes/lnd-lab';
const base = `**/api/v1${root}`;
const NODE_REFRESH_MS = 30_000;

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

for (const theme of ['light', 'dark']) {
  test.describe(`operational overview in ${theme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('lightning-driver.theme', value), theme);
      await installSyntheticApi(page);
    });

    test('partial activity, a delayed fleet and failed fees leave balances, selection and palette usable', async ({ page }) => {
      const fleet = deferred();
      await page.route('**/api/v1/nodes', async route => {
        await fleet.promise;
        const node = fixture('node_lnd');
        await route.fulfill({ json: { ...fixture('nodes_page'), truncated: true, items: [
          { ...node, status: { ...node.status, stale: true, synced_to_graph: null, block_height: null } },
        ] } });
      });
      await page.route(`${base}/invoices?*`, route => route.abort());
      await page.route(`${base}/fee-estimates`, route => route.abort(), { times: 1 });
      await page.goto(root);
      const fees = page.getByRole('region', { name: 'Fee estimates' });
      const health = page.getByRole('region', { name: 'Fleet health' });
      const feed = page.getByRole('region', { name: 'Recent activity' });
      await expect(health.getByText('Loading fleet…')).toBeVisible();
      await expect(page.getByText('Local balance', { exact: true })).toBeVisible();
      await expect(feed.getByRole('button', { name: 'Try again' })).toBeVisible();
      await expect(feed).not.toContainText('No recent activity');
      await expect(page.getByTestId('page-cursor')).toHaveCount(0);
      await expect(page.getByText('Select a payment')).toBeVisible();
      const trigger = page.getByRole('button', { name: /^Go to/ });
      await trigger.click();
      await expect(page.getByRole('dialog', { name: 'Go to' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      await feed.getByRole('link', { name: /Open payment/ }).click();
      const lifecycle = page.getByRole('region', { name: 'Payment lifecycle' });
      await expect(lifecycle).toContainText('Completed');
      await expect(lifecycle).not.toContainText('Sent to node');
      await fees.getByRole('button', { name: 'Try again' }).click();
      await expect(fees.getByText(/Since open · Collecting trend/)).toBeVisible();
      await expect(fees.getByRole('slider')).toHaveCount(0);
      await expect(page.getByText(/Mempool unavailable on this node/)).toBeVisible();
      fleet.resolve();
      await expect(health).toContainText('Graph: Not reported');
      await expect(health).toContainText('Block height: Not reported');
      await expect(health).toContainText('Partial fleet');
      await expect(health).toContainText('Stale');
      await expect(health).not.toContainText(/uptime|availability|%/i);
      await expectNoHorizontalOverflow(page);
      await page.reload();
      await expect(lifecycle).toContainText('Completed');
      await page.goBack();
      await expect(lifecycle).toContainText('Select a payment');
      await page.evaluate(() => document.fonts.ready);
      await doubleText(page);
      await expectNoHorizontalOverflow(page);
    });

    test('empty sources, absent balances and null estimates do not turn into zeros or a page error', async ({ page }) => {
      for (const resource of ['invoices', 'operations', 'transactions', 'payments', 'channels'] as const) {
        await page.route(`${base}/${resource}?*`, route => route.fulfill({
          json: { ...fixture(`${resource}_page`), items: [], node_id: 'lnd-lab', network: 'regtest', next_cursor: null, truncated: false },
        }));
      }
      await page.route('**/api/v1/nodes', route => route.fulfill({
        json: { ...fixture('nodes_page'), items: [], next_cursor: null, truncated: false },
      }));
      await page.route(`${base}/balances`, route => route.fulfill({
        json: { ...fixture('balances'), channel_local_msat: null, channel_remote_msat: '0' },
      }));
      await page.route(`${base}/fee-estimates`, route => route.fulfill({
        json: { ...fixture('fee_estimates'), economy: null, normal: null, priority: null },
      }));
      await page.goto(root);
      await expect(page.getByText('No recent activity')).toBeVisible();
      await expect(page.getByText('No nodes', { exact: true })).toBeVisible();
      const channels = page.getByRole('region', { name: 'Lightning channels' });
      await expect(channels).toContainText('Local balanceNot reported');
      await expect(channels).toContainText('Remote balance0 sat');
      await expect(channels.getByRole('img')).toHaveCount(0);
      await expect(page.getByRole('button', { name: /normal · Not reported/ })).toBeVisible();
      await expect(page.getByText(/Collecting trend/)).toHaveCount(0);
      await page.getByRole('button', { name: 'Channel liquidity' }).click();
      await expect(page.getByText('No channels', { exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Node details and policy' })).toHaveAttribute('aria-expanded', 'false');
      await expectNoHorizontalOverflow(page);
    });
  });
}

test('the widget and feed address the same review and Back restores the independent node record', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto(root);
  const widget = page.getByRole('region', { name: 'Payment lifecycle' });
  const feed = page.getByRole('list', { name: 'Recent activity' });
  const review = feed.getByRole('link', { name: 'Payment review created' });
  await expect(review).toBeVisible();
  await feed.getByRole('link', { name: /Open payment/ }).click();
  await expect(widget).toContainText('Completed');
  await widget.getByRole('button', { name: 'Choose recent payment' }).click();
  const choice = widget.getByRole('link', { name: /Review / });
  await expect(choice).toHaveAttribute('href', (await review.getAttribute('href'))!);
  await choice.press('Enter');
  await expect(page).toHaveURL(new RegExp(`review=${UNRESOLVED_OPERATION_ID}`));
  await page.reload();
  await expect(widget).toContainText('Do not pay this invoice again');
  await expect(widget.getByRole('link', { name: 'Operation details' })).toHaveAttribute('href',
    `${root}/operations/${UNRESOLVED_OPERATION_ID}`);
  const steps = widget.getByRole('listitem');
  await expect(steps.filter({ hasText: 'Authorized and used' })).toContainText('Time not recorded');
  await expect(steps.filter({ hasText: 'Sent to node' })).toContainText('Time not recorded');
  await expect(steps.filter({ hasText: 'Last state change' })).toContainText('12:00:10');
  await expect(steps.filter({ hasText: 'Last checked' })).toContainText('12:00:30');
  await expect(steps.filter({ hasText: 'Final outcome' })).toContainText('Not observed yet');
  expect((await scanAccessibility(page, axe => axe.include('#lifecycle'))).violations).toEqual([]);
  await doubleText(page);
  await expectNoHorizontalOverflow(page);
  await page.goBack();
  await expect(widget).toContainText('Completed');
  await expect(widget).not.toContainText('Sent to node');
});

test('a selected review loads and fails locally while the feed and other reads succeed', async ({ page }) => {
  await installSyntheticApi(page);
  const gate = deferred();
  await page.route(`${base}/operations/${UNRESOLVED_OPERATION_ID}`, async route => {
    await gate.promise;
    await route.abort();
  }, { times: 1 });
  await page.route(`${base}/balances`, route => route.abort());
  await page.route(`${base}/channels?*`, route => route.abort());
  await page.route('**/api/v1/nodes', route => route.abort());
  await page.goto(root);
  await page.getByRole('link', { name: 'Payment review created' }).click();
  await expect(page.getByText('Loading payment review…')).toBeVisible();
  await expect(page.getByRole('link', { name: /Open payment/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /normal · 2 sat/ })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  gate.resolve();
  for (const name of ['Balances', 'Fleet health', 'Payment lifecycle']) {
    await expect(page.getByRole('region', { name, exact: true }).getByRole('button', { name: 'Try again' })).toBeVisible();
  }
  await page.getByRole('region', { name: 'Payment lifecycle' }).getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('list', { name: 'Operation timeline' })).toContainText('Outcome not final');
  await page.getByRole('button', { name: 'Channel liquidity' }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(3);
});

test('held fee, payment and channel reads never delay other sources; missing and inconsistent liquidity stays uncharted', async ({ page }) => {
  await installSyntheticApi(page, { unresolvedOperation: false });
  const gate = deferred();
  for (const resource of ['payments?*', 'fee-estimates']) {
    await page.route(`${base}/${resource}`, async route => {
      await gate.promise;
      await route.fallback();
    });
  }
  const channel = fixture('channels_page').items[0];
  await page.route(`${base}/channels?*`, async route => {
    await gate.promise;
    await route.fulfill({ json: { ...fixture('channels_page'), truncated: true, items: [
      { ...channel, id: 'a', local_msat: null },
      { ...channel, id: 'b', capacity_sat: '1' },
      { ...channel, id: 'c', local_msat: '300000000', remote_msat: '600000000' },
    ] } });
  });
  await page.goto(root);
  await page.getByRole('button', { name: 'Channel liquidity' }).click();
  for (const name of ['fees', 'payments', 'channels']) await expect(page.getByText(`Loading ${name}…`)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Invoice created' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Fleet health' })).toContainText('Online');
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  gate.resolve();
  await expect(page.getByText('Partial channel list')).toBeVisible();
  await expect(page.getByText('Balances exceed reported capacity')).toBeVisible();
  await expect(page.getByRole('img', { name: /Liquidity of channel/ })).toHaveCount(1);
  const shares = page.getByRole('button', { name: 'Shares', exact: true }).last();
  for (const action of ['hover', 'focus', 'click'] as const) {
    await shares[action]();
    await expect(page.getByText(/In neither balance · 100,000 sat · 10% of 1,000,000 sat/)).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await expectNoHorizontalOverflow(page);
});

test('failed refresh keeps the last fee measurement and retry stays inside its card', async ({ page }) => {
  await installSyntheticApi(page);
  await page.clock.install({ time: FIXTURE_NOW });
  await page.goto(root);
  const fees = page.getByRole('region', { name: 'Fee estimates' });
  await expect(fees).toContainText('Collecting trend');
  await page.route(`${base}/fee-estimates`, route => route.abort(), { times: 1 });
  await page.clock.fastForward(NODE_REFRESH_MS);
  await expect(fees).toContainText('Showing last successful read.');
  await expect(fees).toContainText('Stale');
  await expect(fees).toContainText('2 sat/vB');
  await fees.getByRole('button', { name: 'Try again' }).click();
  await expect(fees).not.toContainText('Stale');
  await expect(fees).toContainText('Collecting trend');
});

test('tabbing between network and fleet keeps the focused node clear of the sticky strip at enlarged text', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto(`${root}?review=${UNRESOLVED_OPERATION_ID}`);
  await expect(page.getByRole('list', { name: 'Operation timeline' })).toBeVisible();
  const fleet = page.getByRole('region', { name: 'Fleet health' });
  const node = fleet.getByRole('link', { name: fixture('node_lnd').label });
  await expect(node).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await doubleText(page);
  const link = page.getByRole('link', { name: 'Find a Bitcoin node' });
  await link.evaluate(element => element.scrollIntoView({ block: 'center' }));
  await link.focus();
  await page.keyboard.press('Tab');
  await expect(node).toBeFocused();
  expect(await node.evaluate(element => {
    const box = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  })).toBe(true);
});

test('only proven outcomes group; undated transactions and incoming invoices with a matching hash remain separate', async ({ page }) => {
  await installSyntheticApi(page);
  const settled = operation('pay_invoice', 'succeeded', 'settled', true);
  await page.route(`${base}/operations?*`, route => route.fulfill({
    json: { ...fixture('operations_page'), node_id: 'lnd-lab', network: 'regtest', items: [settled] },
  }));
  await page.route(`${base}/invoices?*`, route => route.fulfill({
    json: { ...fixture('invoices_page'), items: [{ ...fixture('invoices_page').items[0], payment_hash: fixture('payments_page').items[0].payment_hash }] },
  }));
  await page.route(`${base}/transactions?*`, route => route.fulfill({
    json: { ...fixture('transactions_page'), items: [{ ...fixture('transactions_page').items[0], occurred_at: null }] },
  }));
  await page.goto(root);
  const feed = page.getByRole('list', { name: 'Recent activity' });
  await expect(feed.getByRole('link', { name: 'Related operation' })).toBeVisible();
  await expect(feed.getByRole('listitem')).toHaveCount(3);
  await expect(feed.getByRole('listitem').last()).toContainText('Undated');
  await expect(feed.getByRole('link', { name: /Open payment/ })).toHaveAttribute('href', new RegExp(`review=${settled.id}`));
});

test('fees only chart fresh observations, survive navigation, and reset on reload', async ({ page }) => {
  await installSyntheticApi(page);
  await page.clock.install({ time: FIXTURE_NOW });
  let reads = 0;
  await page.route(`${base}/fee-estimates`, route => {
    const data = fixture('fee_estimates');
    const at = new Date(Date.parse(data.observed_at) + reads * NODE_REFRESH_MS).toISOString();
    reads++;
    return route.fulfill({ json: { ...data, observed_at: at, stale: reads === 2, normal: { ...data.normal, estimated_at: at } } });
  });
  await page.goto(root);
  const fees = page.getByRole('region', { name: 'Fee estimates' });
  await expect(fees).toContainText('Collecting trend');
  await page.clock.fastForward(NODE_REFRESH_MS);
  await expect(fees).toContainText('Stale');
  await page.clock.fastForward(NODE_REFRESH_MS);
  await expect(fees.getByRole('slider')).toHaveAttribute('max', '1');
  await page.getByRole('link', { name: 'All payments' }).click();
  await page.goBack();
  await expect(fees.getByRole('slider')).toHaveAttribute('max', '1');
  await page.reload();
  await expect(fees).toContainText('Collecting trend');
  await expect(fees.getByRole('slider')).toHaveCount(0);
});
