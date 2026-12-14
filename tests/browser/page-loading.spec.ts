import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { FIXTURE_NOW, fixture, installSyntheticApi } from './synthetic-api';
import { installMonitoringApi } from './monitoring-api';
import { duration, easing } from '../../src/features/appearance/motion-tokens';

function gate() {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  return { wait, release };
}

test('authenticated bootstrap keeps its existing delayed status and minimum presentation', async ({ page }) => {
  await page.clock.install({ time: FIXTURE_NOW });
  await installSyntheticApi(page);
  await page.clock.pauseAt(FIXTURE_NOW);
  const session = gate();
  let requested = false;
  await page.route('**/api/v1/session', async route => {
    requested = true;
    await session.wait;
    await route.fallback();
  });
  await page.goto('/fleet');
  await expect.poll(() => requested).toBe(true);
  const status = page.getByRole('status').filter({ hasText: /^Loading$/ });
  await page.clock.runFor(999);
  await expect(status).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(status).toHaveCount(1);
  const response = page.waitForResponse('**/api/v1/session');
  session.release();
  await response;
  await page.clock.runFor(1);
  await expect(status).toHaveCount(1);
  await page.clock.runFor(498);
  await expect(status).toHaveCount(1);
  await page.clock.runFor(1);
  await expect(page.getByRole('heading', { name: 'Fleet', exact: true })).toBeVisible();
});

test('a pending shell node lookup does not claim the node is no longer configured', async ({ page }) => {
  await installSyntheticApi(page);
  const node = gate();
  await page.route('**/api/v1/nodes/lnd-lab', async route => {
    await node.wait;
    await route.fallback();
  });
  await page.goto('/fleet');
  await page.getByRole('link', { name: 'LND lab', exact: true }).click();
  await expect(page.getByTestId('page-cursor')).toBeVisible();
  await expect(page.getByText('This node is not configured', { exact: true })).toHaveCount(0);
  node.release();
  await expect(page.getByRole('heading', { name: 'LND lab', exact: true })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
});

test('initial page data keeps the destination header and shell above a decorative cursor', async ({ page }) => {
  await installSyntheticApi(page);
  const data = gate();
  await page.route('**/api/v1/nodes/lnd-lab/payments*', async route => {
    await data.wait;
    await route.fallback();
  });
  await page.goto('/nodes/lnd-lab/payments');
  const header = page.getByRole('heading', { name: 'Payments', exact: true });
  await expect(header).toBeVisible();
  const cursor = page.getByTestId('page-cursor');
  await expect(cursor).toBeVisible();
  await expect(cursor).toHaveCSS('animation-iteration-count', 'infinite');
  await expect(page.getByTestId('page-body')).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('status').filter({ hasText: 'Loading payments…' })).toHaveCount(1);
  expect(await header.evaluate(element => !!element.closest('[inert]'))).toBe(false);
  const geometry = await cursor.evaluate(element => {
    const box = element.getBoundingClientRect();
    const frame = element.parentElement!.getBoundingClientRect();
    const style = getComputedStyle(element);
    return { width: box.width, height: box.height, top: box.top - frame.top, left: box.left - frame.left,
      radius: style.borderRadius, color: style.backgroundColor, foreground: getComputedStyle(document.body).color,
      position: style.position, duration: style.animationDuration, timing: style.animationTimingFunction };
  });
  expect(geometry).toMatchObject({ width: 8, height: 16, top: 14, left: 10, radius: '2px', position: 'absolute', duration: '1s', timing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' });
  expect(geometry.color).toBe(await header.evaluate(element => getComputedStyle(element).color));
  await expect(cursor).toHaveAttribute('aria-hidden', 'true');
  expect(await cursor.getAttribute('tabindex')).toBeNull();
  const evidence = process.env.PAGE_LOADING_EVIDENCE_DIR;
  if (evidence) {
    await mkdir(evidence, { recursive: true });
    await page.screenshot({ path: join(evidence, `payments-pending-${page.viewportSize()!.width}.png`), fullPage: true });
  }
  data.release();
  await expect(cursor).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Payments', exact: true }).or(page.getByRole('table', { name: 'Payments', exact: true }))).toBeVisible();
  await expect(page.getByTestId('page-body')).toHaveAttribute('aria-busy', 'false');
  if (evidence) await page.screenshot({ path: join(evidence, `payments-ready-${page.viewportSize()!.width}.png`), fullPage: true });
});

test('preload is silent and delayed chunk hands off to delayed data as one episode', async ({ page }) => {
  await installSyntheticApi(page);
  const chunk = gate();
  const data = gate();
  let chunkRequested = false;
  let dataRequested = false;
  await page.route('**/assets/PaymentsPage-*.js', async route => {
    chunkRequested = true;
    await chunk.wait;
    await route.continue();
  });
  await page.route('**/api/v1/nodes/lnd-lab/payments*', async route => {
    dataRequested = true;
    await data.wait;
    await route.fallback();
  });
  await page.goto('/nodes/lnd-lab/invoices');
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  const link = page.locator('a[href="/nodes/lnd-lab/payments"]').first();
  await link.hover();
  // Phone sibling links preload on intent; the desktop Navigation uses plain route links.
  if (page.viewportSize()!.width < 1024) await expect.poll(() => chunkRequested).toBe(true);
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  const previousHeight = await page.getByTestId('page-body').evaluate(element => element.getBoundingClientRect().height);
  const exit = await page.getByTestId('page-body').evaluateHandle(frame => {
    const result: { invoice?: boolean; duration?: number; easing?: string } = {};
    const observer = new MutationObserver(() => {
      const body = frame.querySelector(':scope > [inert]');
      if (!body) return;
      observer.disconnect();
      const fade = body.getAnimations().find(animation => animation instanceof CSSTransition && animation.transitionProperty === 'opacity');
      result.invoice = !!body.querySelector('a[href*="/invoices?"]') && getComputedStyle(body).visibility === 'visible';
      result.duration = Number(fade?.effect?.getTiming().duration);
      result.easing = getComputedStyle(body).transitionTimingFunction;
    });
    observer.observe(frame, { attributes: true, attributeFilter: ['inert'], subtree: true });
    return result;
  });
  await link.click();
  await expect.poll(() => chunkRequested).toBe(true);
  await expect(page.getByRole('heading', { name: 'Payments', exact: true })).toBeVisible();
  const cursor = page.getByTestId('page-cursor');
  await expect(cursor).toBeVisible();
  expect(await exit.jsonValue()).toEqual({ invoice: true, duration: duration.base, easing });
  const original = await cursor.elementHandle();
  await expect.poll(() => page.getByTestId('page-body').evaluate(element => Number(getComputedStyle(element.firstElementChild!).opacity))).toBe(0);
  expect(await page.getByTestId('page-body').evaluate(element => element.getBoundingClientRect().height)).toBeGreaterThanOrEqual(previousHeight);
  chunk.release();
  await expect.poll(() => dataRequested).toBe(true);
  await expect(page.getByTestId('page-body').locator(':scope > [inert]')).toHaveCSS('visibility', 'hidden');
  expect(await original!.evaluate(element => element === document.querySelector('[data-testid="page-cursor"]'))).toBe(true);
  await expect(page.getByRole('status').filter({ hasText: 'Loading payments…' })).toHaveCount(1);
  data.release();
  await expect(cursor).toHaveCount(0);
  await expect(page.getByTestId('page-body')).toHaveAttribute('aria-busy', 'false');
});

test('fast and warm-cache navigation has no manufactured hold; local filters do not blank the page', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/payments');
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await page.locator('a[href="/nodes/lnd-lab/invoices"]').first().click();
  await expect(page.getByRole('heading', { name: 'Invoices', exact: true })).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('a[href="/nodes/lnd-lab/payments"]').first().click();
  await expect(page.getByRole('heading', { name: 'Payments', exact: true })).toBeVisible();
  await expect(page.getByTestId('page-body')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  const data = gate();
  await page.route('**/api/v1/nodes/lnd-lab/payments?*', async route => {
    if (new URL(route.request().url()).searchParams.has('status')) await data.wait;
    await route.fallback();
  });
  await page.getByRole('combobox', { name: 'State', exact: true }).click();
  await page.getByRole('option', { name: 'Failed', exact: true }).click();
  await expect(page).toHaveURL(/status=failed/);
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  data.release();
});

test('reduced motion and forced colors keep the pending cursor steady and perceivable, then reveal empty content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  await installSyntheticApi(page);
  const data = gate();
  await page.route('**/api/v1/nodes/lnd-lab/payments*', async route => {
    await data.wait;
    await route.fulfill({ json: { ...fixture('payments_page'), items: [] } });
  });
  await page.goto('/nodes/lnd-lab/payments');
  const cursor = page.getByTestId('page-cursor');
  await expect(cursor).toBeVisible();
  expect(await cursor.evaluate(element => ({ animation: getComputedStyle(element).animationName, opacity: getComputedStyle(element).opacity, color: getComputedStyle(element).backgroundColor })))
    .toMatchObject({ animation: 'none', opacity: '1' });
  expect(await cursor.evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
  expect(await page.getByTestId('page-body').evaluate(element => getComputedStyle(element.firstElementChild!).transitionProperty)).toBe('none');
  data.release();
  await expect(page.getByText('No payments on this node.', { exact: true })).toBeVisible();
  await expect(cursor).toHaveCount(0);
});

async function expectInvoicesSettled(page: Page) {
  await expect(page).toHaveURL('/nodes/lnd-lab/invoices');
  await expect(page.getByRole('heading', { name: 'Invoices', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Payments', exact: true })).toHaveCount(0);
  await expect(page.getByTestId('page-body')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Open invoice / }).first()).toBeVisible();
}

async function watchForStalePaint(page: Page) {
  return page.evaluateHandle(() => {
    const violations = new Set<string>();
    let settled = false;
    const check = () => {
      const body = document.querySelector('[data-testid="page-body"]');
      if (!body) return;
      if (location.pathname.endsWith('/invoices') && body.getAttribute('aria-busy') === 'false') settled = true;
      if (body.textContent?.match(/Open payment |Payments unavailable|Try again/)) violations.add('stale body');
      if (settled && document.querySelector('[data-testid="page-cursor"], [data-testid="page-body"] > [inert]')) {
        violations.add('restarted loading');
      }
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true });
    return () => {
      observer.disconnect();
      return [...violations];
    };
  });
}

test('Invoices → Payments → Invoices: history supersedes a delayed route chunk', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installSyntheticApi(page);
  const chunk = gate();
  const asset = '**/assets/PaymentsPage-*.js';
  await page.route(asset, async route => {
    await chunk.wait;
    await route.continue();
  });
  await page.goto('/nodes/lnd-lab/invoices');
  await expectInvoicesSettled(page);
  const requested = page.waitForRequest(asset);
  await page.locator('a[href="/nodes/lnd-lab/payments"]').first().click();
  await requested;
  await expect(page.getByTestId('page-cursor')).toBeVisible();
  const outgoing = page.getByTestId('page-body').locator(':scope > [inert]');
  await expect(outgoing).toHaveCSS('transition-property', 'none');
  await expect(outgoing).toHaveCSS('opacity', '0');
  const watch = await watchForStalePaint(page);
  await page.goBack();
  await expectInvoicesSettled(page);
  const loaded = page.waitForResponse(asset);
  chunk.release();
  await (await loaded).finished();
  await page.waitForLoadState('networkidle');
  await expectInvoicesSettled(page);
  expect(await watch.evaluate(stop => stop())).toEqual([]);
});

for (const outcome of ['success', 'error']) {
  test(`On-chain → Payments → Invoices: a superseded ${outcome} cannot repaint the settled page`, async ({ page }) => {
    await installSyntheticApi(page);
    // Simulate a transport that delivers the abandoned response despite abort.
    await page.addInitScript(() => {
      const fetch = window.fetch;
      window.fetch = (input, init) => fetch(input, String(input).includes('/lnd-lab/payments?')
        ? { ...init, signal: null } : init);
    });
    const payments = gate();
    const api = '**/api/v1/nodes/lnd-lab/payments?*';
    await page.route(api, async route => {
      await payments.wait;
      if (outcome === 'success') return route.fallback();
      await route.fulfill({ status: 400, json: { error: {
        code: 'invalid_request', message: 'Payments unavailable.', request_id: '00000000-0000-4000-8000-0000000009fe',
        operation_id: null, outcome: 'not_applicable',
      } } });
    });
    await page.goto('/nodes/lnd-lab/onchain');
    await expect(page.getByRole('link', { name: /Open transaction / }).first()).toBeVisible();
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    const requested = page.waitForRequest(api);
    await page.locator('a[href="/nodes/lnd-lab/payments"]').first().click();
    await requested;
    await expect(page.getByTestId('page-cursor')).toBeVisible();
    const watch = await watchForStalePaint(page);
    await page.locator('a[href="/nodes/lnd-lab/invoices"]').first().click();
    await expectInvoicesSettled(page);
    const late = page.waitForResponse(api);
    payments.release();
    const response = await late;
    expect(response.status()).toBe(outcome === 'success' ? 200 : 400);
    await response.finished();
    await page.waitForLoadState('networkidle');
    await expectInvoicesSettled(page);
    expect(await watch.evaluate(stop => stop())).toEqual([]);
  });
}

test('terminal failure reveals the existing retry action and retry starts a new page episode', async ({ page }) => {
  await installSyntheticApi(page);
  const first = gate();
  const retry = gate();
  let fail = true;
  await page.route('**/api/v1/nodes/lnd-lab/payments*', async route => {
    if (fail) {
      await first.wait;
      await route.fulfill({ status: 400, json: { error: { code: 'invalid_request', message: 'Payments unavailable.', request_id: '00000000-0000-4000-8000-0000000009fe', operation_id: null, outcome: 'not_applicable' } } });
    } else {
      await retry.wait;
      await route.fallback();
    }
  });
  await page.goto('/nodes/lnd-lab/payments');
  await expect(page.getByTestId('page-cursor')).toBeVisible();
  first.release();
  const button = page.getByRole('button', { name: 'Try again', exact: true });
  await expect(button).toBeVisible();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  fail = false;
  await button.click();
  await expect(page.getByTestId('page-cursor')).toBeVisible();
  retry.release();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
  await expect(button).toHaveCount(0);
});

test('a page-owned lazy overview chunk participates even after the route itself resolves', async ({ page }) => {
  await installMonitoringApi(page);
  const chunk = gate();
  await page.route('**/assets/BitcoinOverview-*.js', async route => {
    await chunk.wait;
    await route.continue();
  });
  await page.goto('/nodes/bitcoin-lab');
  await expect(page.getByTestId('page-cursor')).toBeVisible();
  await expect(page.getByRole('heading', { name: fixture('node_bitcoin').label, exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Loading overview…' })).toHaveCount(1);
  chunk.release();
  await expect(page.getByTestId('page-cursor')).toHaveCount(0);
});
