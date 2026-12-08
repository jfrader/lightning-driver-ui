import { expect, test } from '@playwright/test';
import { FIXTURE_NOW, fixture, installSyntheticApi, operation, unresolvedOperation } from './synthetic-api';

for (const expired of [false, true]) {
  test(`pagination retains the previous observation inert until replacement or expiry (expired: ${expired})`, async ({ page }) => {
    await installSyntheticApi(page);
    await page.clock.install({ time: FIXTURE_NOW });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let nextReads = 0;
    const source = fixture('payments_page');
    const oldHash = source.items[0].payment_hash;
    const newHash = 'd'.repeat(64);
    await page.route('**/api/v1/nodes/lnd-lab/payments?*', async route => {
      const next = new URL(route.request().url()).searchParams.has('cursor');
      if (next) { nextReads += 1; await gate; }
      if (next && expired) return route.fulfill({ status: 409, json: { error: {
        code: 'cursor_expired', message: 'This list expired.', request_id: '00000000-0000-4000-8000-0000000009fd', operation_id: null, outcome: 'not_applicable',
      } } });
      return route.fulfill({ json: {
        ...source, node_id: 'lnd-lab', items: [{ ...source.items[0], payment_hash: next ? newHash : oldHash }],
        observed_at: next ? '2026-10-21T12:01:00Z' : '2026-10-21T12:00:00Z', next_cursor: next ? null : 'next-snapshot',
      } });
    });
    await page.goto('/nodes/lnd-lab/payments');
    const oldRow = page.getByRole('link', { name: new RegExp(`Open payment ${oldHash.slice(0, 8)}`) });
    await expect(oldRow).toBeVisible();
    const region = page.getByTestId('local-region').filter({ has: page.locator(`a[href*="${oldHash}"]`) });
    const observed = await region.getByText(/^Observed /).getAttribute('title');
    await page.getByRole('button', { name: 'Next page' }).dblclick();
    await expect.poll(() => nextReads).toBe(1);
    const retained = region.locator('[data-retained="true"]');
    await expect(retained).toHaveAttribute('inert', '');
    await expect(retained.getByText(/^Observed /)).toHaveAttribute('title', observed!);
    expect(Number(await retained.evaluate(el => getComputedStyle(el).opacity))).toBeGreaterThanOrEqual(.97);
    expect(Number(await retained.evaluate(el => getComputedStyle(el).opacity))).toBeLessThan(1);
    await expect(region.getByRole('status').filter({ hasText: 'Loading payments…' })).toHaveCount(1);
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    // Keyboard activation cannot reach the retained pager or row; navigation outside it stays usable.
    await page.keyboard.press('Tab');
    expect(await retained.evaluate(el => el.contains(document.activeElement))).toBe(false);
    expect(nextReads).toBe(1);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(retained).toHaveCSS('opacity', '1');
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    await page.emulateMedia({ forcedColors: 'none' });
    release();
    if (expired) {
      await expect(page.getByText('This list expired')).toBeVisible();
      await expect(oldRow).toHaveCount(0);
      await page.getByRole('button', { name: 'Load first page' }).click();
      await expect(oldRow).toBeVisible();
    } else {
      await expect(page.getByRole('link', { name: /Open payment dddddddd/ })).toBeVisible();
      await expect(oldRow).toHaveCount(0);
    }
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    await expect(page.locator('[data-retained="true"]')).toHaveCount(0);
  });
}

const settledOperation = () => ({
  ...unresolvedOperation(), state: 'succeeded', stage: 'settled',
  result: operation('pay_invoice', 'succeeded', 'settled', true).result,
});

test('navigation away from a pending list stays available and a late snapshot cannot restore it', async ({ page }) => {
  await installSyntheticApi(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const source = fixture('payments_page');
  await page.route('**/api/v1/nodes/lnd-lab/payments?*', async route => {
    const next = new URL(route.request().url()).searchParams.has('cursor');
    if (next) await gate;
    return route.fulfill({ json: { ...source, node_id: 'lnd-lab', next_cursor: next ? null : 'next-snapshot' } });
  });
  await page.goto('/nodes/lnd-lab/payments');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.locator('[data-retained="true"]')).toHaveCount(1);
  const nav = page.viewportSize()!.width < 768 ? 'Sections' : 'Node sections';
  await page.getByRole('navigation', { name: nav }).getByRole('link', { name: 'Channels', exact: true }).click();
  await expect(page).toHaveURL(/\/channels$/);
  release();
  await expect(page.getByRole('heading', { name: 'Channels', exact: true })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await expect(page.locator('[data-retained="true"]')).toHaveCount(0);
});

test('overview requests and renders five payments while Payments keeps its normal page size', async ({ page }) => {
  await installSyntheticApi(page);
  const limits: number[] = [];
  const source = fixture('payments_page');
  const available = Array.from({ length: 12 }, (_, index) => ({
    ...source.items[0], payment_hash: index.toString(16).padStart(64, '0'),
  }));
  await page.route('**/api/v1/nodes/lnd-lab/payments?*', (route) => {
    const limit = Number(new URL(route.request().url()).searchParams.get('limit'));
    limits.push(limit);
    return route.fulfill({ json: { ...source, node_id: 'lnd-lab', items: available.slice(0, limit), next_cursor: null } });
  });
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('link', { name: /Open payment/ })).toHaveCount(5);
  expect(limits).toEqual([5]);
  await page.getByRole('link', { name: 'All payments', exact: true }).click();
  await expect(page.getByRole('link', { name: /Open payment/ })).toHaveCount(available.length);
  expect(limits).toEqual([5, 100]);
});

for (const initiallyEmpty of [false, true]) {
  test(`attention refreshes without navigation or focus changes (initially empty: ${initiallyEmpty})`, async ({ page }) => {
    await installSyntheticApi(page);
    await page.clock.install({ time: FIXTURE_NOW });
    let state = initiallyEmpty ? 'empty' : 'unknown';
    let reads = 0;
    await page.route('**/api/v1/nodes/lnd-lab/operations?*', (route) => {
      reads += 1;
      const op = state === 'succeeded' ? settledOperation() : unresolvedOperation();
      const nonterminal = new URL(route.request().url()).searchParams.get('state') === 'nonterminal';
      return route.fulfill({ json: {
        ...fixture('operations_page'), node_id: 'lnd-lab', network: 'regtest',
        items: state === 'empty' || (nonterminal && state === 'succeeded') ? [] : [op], next_cursor: null,
      } });
    });
    await page.goto('/nodes/lnd-lab');
    await expect.poll(() => reads).toBeGreaterThan(0);
    const warning = page.getByRole('heading', { name: 'Needs attention' });
    if (initiallyEmpty) {
      await expect(warning).toHaveCount(0);
      state = 'unknown';
      await page.clock.fastForward(fixture('public_policy').operation_poll_seconds * 1000);
    }
    await expect(warning).toBeVisible();
    state = 'succeeded';
    await page.clock.fastForward(fixture('public_policy').operation_poll_seconds * 1000);
    await expect(warning).toHaveCount(0);
    await expect(page).toHaveURL(/\/nodes\/lnd-lab$/);
  });
}

test('the active operation list polls but archived cursor pages do not', async ({ page }) => {
  await installSyntheticApi(page);
  await page.clock.install({ time: FIXTURE_NOW });
  let succeeded = false;
  let archiveReads = 0;
  await page.route('**/api/v1/nodes/lnd-lab/operations?*', (route) => {
    if (new URL(route.request().url()).searchParams.has('cursor')) archiveReads += 1;
    return route.fulfill({ json: {
      ...fixture('operations_page'), node_id: 'lnd-lab', network: 'regtest', next_cursor: null,
      items: [succeeded ? settledOperation() : unresolvedOperation()],
    } });
  });
  await page.goto('/nodes/lnd-lab/operations');
  await expect(page.getByText('Outcome unknown', { exact: true }).filter({ visible: true })).toBeVisible();
  succeeded = true;
  await page.clock.fastForward(fixture('public_policy').operation_poll_seconds * 1000);
  await expect(page.getByText('Paid', { exact: true })).toBeVisible();
  await page.goto('/nodes/lnd-lab/operations?cursor=archive');
  await expect(page.getByText('Paid', { exact: true })).toBeVisible();
  expect(archiveReads).toBe(1);
  const before = archiveReads;
  await page.clock.fastForward(fixture('public_policy').operation_poll_seconds * 3000);
  expect(archiveReads).toBe(before);
});

test('list polling pauses while the document is hidden', async ({ page }) => {
  await installSyntheticApi(page);
  await page.clock.install({ time: FIXTURE_NOW });
  let reads = 0;
  await page.route('**/api/v1/nodes/lnd-lab/operations?*', (route) => {
    reads += 1;
    return route.fallback();
  });
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const before = reads;
  await page.clock.fastForward(fixture('public_policy').operation_poll_seconds * 3000);
  expect(reads).toBe(before);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => reads).toBeGreaterThan(before);
});
