import { vars } from '@jfrader/tokens/vars';
import { expect, test } from '@playwright/test';
import { FIXTURE_NOW, fixture, installSyntheticApi, operation, unresolvedOperation } from './synthetic-api';

for (const scope of [
  { resource: 'payments', fixture: 'payments_page', field: 'status', label: 'State', first: 'Failed', second: 'Pending' },
  { resource: 'invoices', fixture: 'invoices_page', field: 'status', label: 'State', first: 'Unpaid', second: 'Paid' },
  { resource: 'channels', fixture: 'channels_page', field: 'state', label: 'State', first: 'Inactive', second: 'Closing' },
  { resource: 'operations', fixture: 'operations_page', field: 'state', label: 'State', first: 'Failed', second: 'Pending' },
  { resource: 'operations', fixture: 'operations_page', field: 'kind', label: 'Action', first: 'Create invoice', second: 'Pay invoice' },
] as const) {
  test(`${scope.resource} ${scope.field} changes discard rows from the previous filter, including mid-pending`, async ({ page }) => {
    await installSyntheticApi(page);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route(`**/api/v1/nodes/lnd-lab/${scope.resource}?*`, async route => {
      const filter = new URL(route.request().url()).searchParams.get(scope.field);
      if (filter === (scope.resource === 'channels' ? 'active' : null)) return route.fallback();
      await gate;
      return route.fulfill({ json: { ...fixture(scope.fixture), node_id: 'lnd-lab', items: [], next_cursor: null } });
    });
    await page.goto(`/nodes/lnd-lab/${scope.resource}`);
    const rows = page.locator('a[data-row-primary]');
    await expect(rows.first()).toBeVisible();
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    for (const option of [scope.first, scope.second]) {
      await page.getByRole('combobox', { name: scope.label, exact: true }).click();
      await page.getByRole('option', { name: option, exact: true }).click();
      await expect(page.getByTestId('local-region').locator('p').filter({ hasText: `Loading ${scope.resource}…` })).toBeVisible();
      await expect(rows).toHaveCount(0);
      await expect(page.locator('[data-retained="true"]')).toHaveCount(0);
      await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    }
    release();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(rows).toHaveCount(0);
  });
}

// Axe skips inert descendants. Measure each rendered text node against its composited backdrop.
function measureSnapshot(root: Element) {
  const rgba = (value: string) => value.match(/[\d.]+/g)!.map(Number);
  const luminance = (rgb: number[]) => rgb.map(value => value / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  const over = (foreground: number[], background: number[]) => {
    const alpha = foreground[3] ?? 1;
    return background.map((value, index) => foreground[index] * alpha + value * (1 - alpha));
  };
  const surfaces = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.trim();
    const element = node.parentElement!;
    if (!text || !element.checkVisibility({ visibilityProperty: true })) continue;
    const ancestors: Element[] = [];
    let opacity = 1;
    for (let cursor: Element | null = element; cursor; cursor = cursor.parentElement) {
      ancestors.unshift(cursor);
      if (root.contains(cursor)) opacity *= Number(getComputedStyle(cursor).opacity);
    }
    const background = ancestors.reduce((bg, ancestor) => over(rgba(getComputedStyle(ancestor).backgroundColor), bg), [255, 255, 255]);
    const color = getComputedStyle(element).color;
    const pair = [luminance(over(rgba(color), background)), luminance(background)].sort((a, b) => a - b);
    surfaces.push({ text, color, opacity, contrast: (pair[1] + .05) / (pair[0] + .05) });
  }
  return surfaces;
}

for (const { theme, expired } of ['dark', 'light'].flatMap(theme => [false, true].map(expired => ({ theme, expired })))) {
  test(`pagination retains the previous observation inert until replacement or expiry (${theme}, expired: ${expired})`, async ({ page }) => {
    await installSyntheticApi(page);
    await page.addInitScript(value => localStorage.setItem('lightning-driver.theme', value), theme);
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
    const loading = page.getByText('Loading payments…', { exact: true });
    await expect(loading).toHaveCount(0);
    const snapshotTop = () => region.evaluate(root =>
      root.querySelector('[data-retained]')!.getBoundingClientRect().top - root.getBoundingClientRect().top);
    const settledTop = await snapshotTop();
    const settled = await region.locator('[data-retained="false"]').evaluate(measureSnapshot);
    const marker = page.getByTestId('local-region').getByText('Succeeded', { exact: true }).locator('[aria-hidden="true"]');
    const mutedChrome = await region.evaluate((root, token) => {
      const probe = document.createElement('span');
      probe.style.color = token;
      root.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    }, vars.color.borderStrong);
    await expect(marker).not.toHaveCSS('background-color', mutedChrome);
    const next = page.getByRole('button', { name: 'Next page' });
    if (expired) await next.dblclick();
    else await next.press('Enter');
    await expect.poll(() => nextReads).toBe(1);
    const retained = region.locator('[data-retained="true"]');
    await expect(retained).toHaveAttribute('inert', '');
    const blocked = retained.locator('button').filter({ hasText: 'Next page' });
    await expect(blocked).toBeVisible();
    await expect(blocked).toHaveAttribute('aria-disabled', 'true');
    expect(await blocked.evaluate(button => button.matches(':disabled'))).toBe(true);
    await blocked.click({ force: true });
    await blocked.evaluate(button => button.focus());
    await expect(blocked).not.toBeFocused();
    await page.keyboard.press('Enter');
    expect(await blocked.evaluate(button => button.matches(':hover, :focus-visible'))).toBe(false);
    await expect(blocked).toHaveCSS('border-style', 'dashed');
    await expect(retained.getByText(/^Observed /)).toHaveAttribute('title', observed!);
    const surfaces = await retained.evaluate(measureSnapshot);
    expect(surfaces.map(surface => surface.text)).toEqual(expect.arrayContaining(['Succeeded', expect.stringMatching(/^Observed /)]));
    expect(surfaces.map(({ text, color }) => ({ text, color }))).toEqual(settled.map(({ text, color }) => ({ text, color })));
    for (const { text, opacity, contrast } of surfaces) {
      expect(opacity, text).toBe(1);
      expect(contrast, text).toBeGreaterThanOrEqual(4.5);
    }
    await expect(marker).toBeVisible();
    await expect(marker).toHaveCSS('background-color', mutedChrome);
    await expect(region.getByRole('status').filter({ hasText: 'Loading payments…' })).toHaveCount(1);
    await expect(loading).toBeVisible();
    await expect(loading).toHaveAttribute('aria-live', 'polite');
    await expect(loading).toHaveCSS('clip', 'auto');
    await expect(loading).toHaveCSS('clip-path', 'none');
    await expect(loading).toBeInViewport({ ratio: 1 });
    expect(await loading.evaluate(el => el.clientWidth >= el.scrollWidth && el.clientHeight >= el.scrollHeight)).toBe(true);
    expect(await snapshotTop()).toBe(settledTop);
    const [label] = await loading.evaluate(measureSnapshot);
    expect(label.opacity).toBe(1);
    expect(label.contrast).toBeGreaterThanOrEqual(4.5);
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    // Keyboard activation cannot reach the retained pager or row; navigation outside it stays usable.
    await page.keyboard.press('Tab');
    expect(await retained.evaluate(el => el.contains(document.activeElement))).toBe(false);
    expect(nextReads).toBe(1);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(loading).toBeVisible();
    const [forcedLabel] = await loading.evaluate(measureSnapshot);
    expect(forcedLabel.contrast).toBeGreaterThanOrEqual(4.5);
    await expect(retained).toHaveCSS('opacity', '1');
    await expect(marker).toBeVisible();
    await expect(marker).toHaveCSS('outline-style', 'dashed');
    await expect(marker).not.toHaveCSS('outline-width', '0px');
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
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
    await expect(loading).toHaveCount(0);
    await expect(marker).toBeVisible();
    await expect(marker).not.toHaveCSS('outline-style', 'dashed');
    if (!expired) {
      const first = page.getByRole('button', { name: 'First page', exact: true });
      await expect(first).toBeEnabled();
      await first.press('Enter');
      await expect(oldRow).toBeVisible();
      await expect(next).toBeEnabled();
    }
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
  await expect(page).toHaveURL(/\/channels(?:\?state=active)?$/);
  release();
  await expect(page.getByRole('heading', { name: 'Channels', exact: true })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await expect(page.locator('[data-retained="true"]')).toHaveCount(0);
});

test('overview limits the mixed feed and each source to ten while Payments keeps its normal page size', async ({ page }) => {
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
  const feed = page.getByRole('list', { name: 'Recent activity' });
  await expect(feed.getByRole('listitem')).toHaveCount(10);
  await expect(feed.getByRole('link', { name: /Open payment/ }).first()).toBeVisible();
  await expect(page.getByText(/Partial activity/)).toBeVisible();
  expect(limits).toEqual([10]);
  await page.getByRole('link', { name: 'All payments', exact: true }).click();
  await expect(page.getByRole('link', { name: /Open payment/ })).toHaveCount(available.length);
  expect(limits).toEqual([10, 100]);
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
  await expect(page.getByText('Outcome unknown', { exact: true }).filter({ visible: true })).toHaveAttribute('data-app-status', 'unknown');
  succeeded = true;
  await page.clock.fastForward(fixture('public_policy').operation_poll_seconds * 1000);
  await expect(page.getByText('Paid', { exact: true })).toBeVisible();
  await expect(page.getByText('Paid', { exact: true })).toHaveAttribute('data-app-status', 'success');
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
  await expect(page.getByRole('link', { name: 'Payment review created' })).toBeVisible();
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
