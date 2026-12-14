import { expect, test, type Page } from '@playwright/test';
import examples from '../../contract/examples.v1.json' with { type: 'json' };
import { FIXTURE_NOW, fixture, installSyntheticApi, UNRESOLVED_OPERATION_ID } from './synthetic-api';
import { installMonitoringApi } from './monitoring-api';

const NODE_REFRESH_MS = 30_000;

test('an operation sheet query fallback stays local and identifies the requested operation', async ({ page }) => {
  await installSyntheticApi(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route(`**/api/v1/nodes/lnd-lab/operations/${UNRESOLVED_OPERATION_ID}`, async route => {
    await gate;
    await route.fallback();
  });
  await page.goto(`/nodes/lnd-lab/payments?operation=${UNRESOLVED_OPERATION_ID}`);
  const sheet = page.getByRole('dialog', { name: 'Operation', exact: true });
  await expect(sheet.getByRole('status').filter({ hasText: `Loading operation ${UNRESOLVED_OPERATION_ID}…` })).toHaveCount(1);
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await expect(sheet.locator('[aria-busy="true"]')).toHaveCount(1);
  await expect(sheet.getByRole('button', { name: 'Close', exact: true })).toBeEnabled();
  release();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Payment operation', exact: true })).toBeVisible();
});

test('a balance widget loads locally and preserves its observation during refresh', async ({ page }) => {
  await installSyntheticApi(page);
  await page.clock.install({ time: FIXTURE_NOW });
  let release!: () => void;
  let gate = new Promise<void>(resolve => { release = resolve; });
  let reads = 0;
  await page.route('**/api/v1/nodes/lnd-lab/balances', async route => {
    reads += 1;
    await gate;
    return route.fulfill({ json: fixture('balances') });
  });
  await page.goto('/nodes/lnd-lab');
  const balances = page.getByRole('region', { name: 'Balances', exact: true });
  await expect(balances.getByRole('status')).toHaveText('Loading balances…');
  await expect(page.getByRole('heading', { name: 'Recent payments' })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  release();
  await expect(balances.getByText('Local balance', { exact: true })).toBeVisible();
  const stamp = await balances.getByText(/^Observed /).getAttribute('title');
  gate = new Promise<void>(resolve => { release = resolve; });
  await page.clock.fastForward(NODE_REFRESH_MS);
  await expect.poll(() => reads).toBe(2);
  await expect(balances.locator('[aria-busy="true"]')).toHaveCount(1);
  await expect(balances.getByText(/^Observed /)).toHaveAttribute('title', stamp!);
  await expect(balances.locator('[data-retained="true"], [inert]')).toHaveCount(0);
  await expect(balances.getByRole('status')).toBeEmpty();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  release();
  await expect(balances.locator('[aria-busy="true"]')).toHaveCount(0);
});

test('changing a tower inspector shows the new identity, never the previous details', async ({ page }) => {
  await installMonitoringApi(page);
  const source = fixture('watchtower_towers_page');
  const first = source.items[0].pubkey;
  const second = `02${'2'.repeat(64)}`;
  await page.route('**/api/v1/nodes/lnd-lab/watchtower/client/towers?*', route => route.fulfill({ json: {
    ...source, items: [source.items[0], { ...source.items[0], pubkey: second, addresses: ['second.example:9911'] }],
  } }));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route(`**/api/v1/nodes/lnd-lab/watchtower/client/towers/${second}`, async route => {
    await gate;
    return route.fulfill({ json: { ...fixture('watchtower_tower_detail'), pubkey: second, addresses: ['new-detail.example:9911'] } });
  });
  await page.goto(`/nodes/lnd-lab/watchtower?selected=${first}`);
  const inspector = page.getByRole('complementary', { name: 'Selected tower' });
  await expect(inspector.getByText('127.0.0.1:9911', { exact: true })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await page.locator(`a[data-row-primary][href*="${second}"]`).click();
  await expect(inspector.getByText(second, { exact: true })).toBeVisible();
  await expect(inspector.getByTestId('local-region').getByRole('status')).toHaveText('Loading tower…');
  await expect(inspector.getByText('127.0.0.1:9911', { exact: true })).toHaveCount(0);
  await expect(inspector.locator('[aria-busy="true"]')).toHaveCount(1);
  await expect(inspector.getByRole('link', { name: 'Hide' })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Towers', exact: true })).toBeVisible();
  release();
  await expect(inspector.getByText('new-detail.example:9911')).toBeVisible();
});

test('monitoring polling keeps its observation readable, silent and undimmed', async ({ page }) => {
  await installMonitoringApi(page);
  await page.clock.install({ time: FIXTURE_NOW });
  let reads = 0;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/nodes/bitcoin-lab/bitcoin', async route => {
    reads += 1;
    if (reads > 1) await gate;
    return route.fulfill({ json: fixture('bitcoin_info') });
  });
  await page.goto('/nodes/bitcoin-lab');
  await expect(page.getByText('Synced', { exact: true })).toBeVisible();
  const content = page.getByTestId('local-region');
  const stamp = await content.getByText(/^Observed /).getAttribute('title');
  await page.clock.fastForward(NODE_REFRESH_MS);
  await expect.poll(() => reads).toBe(2);
  await expect(content.locator('[aria-busy="true"]')).toHaveCount(1);
  await expect(content.getByText(/^Observed /)).toHaveAttribute('title', stamp!);
  await expect(content.locator('[data-retained="true"], [inert]')).toHaveCount(0);
  await expect(content.getByRole('status')).toBeEmpty();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  release();
  await expect(content.locator('[aria-busy="true"]')).toHaveCount(0);
});

/** Counts full document loads, so a test can prove the app never reloaded. */
async function countLoads(page: Page) {
  let loads = 0;
  page.on('load', () => {
    loads += 1;
  });
  return () => loads;
}

test('the node chooser agrees with the observed node, not an older fleet page', async ({ page }) => {
  await installSyntheticApi(page);
  const node = examples.fixtures.node_lnd.value;
  // The registry page as it was before the node's first observation.
  await page.route('**/api/v1/nodes', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        ...examples.fixtures.nodes_page.value,
        items: [{ ...node, network: 'unknown', status: { ...node.status, status: 'unsupported' } }],
        next_cursor: null,
        truncated: false,
      }),
    }),
  );
  await page.goto('/nodes/lnd-lab');

  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  const chooser = page.getByRole('combobox', { name: 'Node' });
  await expect(chooser).toHaveText(/LND lab · Regtest/);
  await expect(chooser).not.toHaveText(/Unknown network|unsupported/);
});

test('a created invoice is on the invoice list when the operator returns to it, without a reload', async ({ page }) => {
  const loads = await countLoads(page);
  await installSyntheticApi(page);
  let confirmed = false;
  await page.route('**/api/v1/nodes/lnd-lab/invoices?*', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        ...examples.fixtures.invoices_page.value,
        node_id: 'lnd-lab',
        observed_at: '2026-10-21T12:00:00Z',
        items: confirmed ? examples.fixtures.invoices_page.value.items : [],
        next_cursor: null,
      }),
    }),
  );
  await page.route('**/api/v1/nodes/lnd-lab/operations/*/confirm', (route) => {
    confirmed = true;
    return route.fallback();
  });

  await page.goto('/nodes/lnd-lab/invoices');
  await expect(page.getByText('No invoices on this node.')).toBeVisible();
  await page.getByRole('button', { name: 'Create invoice' }).click();
  await page.getByLabel(/^Amount \(sat\)/).fill('2500');
  await page.getByRole('dialog').getByRole('button', { name: 'Create invoice', exact: true }).click();
  const review = page.getByRole('dialog', { name: 'Create invoice', exact: true });
  await expect(review.getByRole('heading', { name: 'Invoice operation' })).toBeVisible();

  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();

  const hash = examples.fixtures.invoices_page.value.items[0].payment_hash;
  await expect(page.getByRole('link', { name: new RegExp(`\\(Open invoice ${hash.slice(0, 8)}\\)$`) }).first()).toBeVisible();
  await expect(page.getByText('No invoices on this node.')).toHaveCount(0);
  expect(loads()).toBe(1);
});
