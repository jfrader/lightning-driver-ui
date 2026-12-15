import { expect, test } from '@playwright/test';
import { scanAccessibility } from './accessibility';
import { fixture, installSyntheticApi, syntheticChannels, UNRESOLVED_OPERATION_ID } from './synthetic-api';
import { isPhone } from './support';
import { doubleText } from './text-size';

test.beforeEach(async ({ page }) => {
  test.skip(isPhone(page), 'desktop rail only');
  await installSyntheticApi(page);
});

test('@layout rail distinguishes the current collection, hover and keyboard focus', async ({ page }) => {
  const node = { ...fixture('node_lnd'), label: 'North relay — testing long node names' };
  await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: node }));
  await page.goto('/nodes/lnd-lab/channels');
  const rail = page.getByRole('navigation', { name: 'Node sections' });
  const current = rail.getByRole('link', { name: 'Channels' });
  const peers = rail.getByRole('link', { name: 'Peers' });
  await expect(current).toHaveAttribute('aria-current', 'page');
  await expect(rail.locator('[aria-current]')).toHaveCount(1);
  const wallet = rail.getByText('Wallet', { exact: true });
  const network = rail.getByText('Network', { exact: true });
  for (const label of [wallet, network]) await expect(label).toHaveCSS('text-transform', 'none');
  const value = page.getByRole('combobox', { name: 'Node' }).getByText(`${node.label} · Regtest`);
  await expect(value).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const box = await current.boundingBox();
  const next = await peers.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(36);
  const previous = await rail.getByRole('link', { name: 'On-chain' }).boundingBox();
  expect((await network.boundingBox())!.y - previous!.y - previous!.height).toBeGreaterThan(next!.y - box!.y - box!.height);
  const edge = await current.evaluate(el => getComputedStyle(el).boxShadow);
  expect(edge).toContain('inset');
  await peers.hover();
  await expect(peers).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(peers).not.toHaveCSS('box-shadow', edge);
  await peers.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(current).toBeFocused();
  await expect(current).toHaveCSS('outline-style', 'solid');
  await expect(current).toHaveCSS('box-shadow', edge);
  const result = await scanAccessibility(page, axe => axe.include('aside[aria-label="Node and sections"]'));
  expect(result.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await doubleText(page);
  expect(await value.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
  const theme = page.getByRole('radiogroup', { name: 'Theme' });
  const segments = theme.getByRole('radio');
  await expect(segments).toHaveCount(3);
  expect(await segments.evaluateAll(items => items.every(item => item.scrollWidth <= item.clientWidth + 1))).toBe(true);
  await page.getByRole('combobox', { name: 'Node' }).click();
  const option = page.getByRole('option', { name: `${node.label} · Regtest` });
  await expect(option).toBeVisible();
  expect(await option.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('switching from a selected channel keeps the collection but not its query, inspector or rows', async ({ page }) => {
  const target = fixture('node_cln');
  const mutations: string[] = [];
  page.on('request', request => {
    if (request.method() === 'POST') mutations.push(request.url());
  });
  await page.route('**/api/v1/nodes', route => route.fulfill({
    json: { ...fixture('nodes_page'), items: [fixture('node_lnd'), target], next_cursor: null },
  }));
  await page.route('**/api/v1/nodes/cln-lab', route => route.fulfill({ json: target }));
  await page.route('**/api/v1/nodes/cln-lab/operations?*', route => route.fulfill({
    json: { ...fixture('operations_page'), node_id: target.id, items: [], next_cursor: null },
  }));
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/nodes/cln-lab/channels?*', async route => {
    await gate;
    await route.fulfill({ json: { ...fixture('channels_page'), node_id: target.id, items: [], next_cursor: null } });
  });
  await page.goto(`/nodes/lnd-lab/channels?state=all&selected=${syntheticChannels()[2].id}`);
  const inspector = page.getByRole('complementary', { name: 'Selected channel' });
  await expect(inspector.getByRole('heading', { name: 'Channel 812x1x0' })).toBeVisible();
  const chooser = page.getByRole('combobox', { name: 'Node' });
  const pending = page.getByRole('button', { name: '1 unresolved operation', exact: true });
  await expect(pending).toBeVisible();
  await chooser.click();
  await page.getByRole('option', { name: /CLN lab/ }).click();
  try {
    await expect(page).toHaveURL('/nodes/cln-lab/channels?state=active');
    await expect(chooser).toContainText('CLN lab · Regtest');
    await expect(page.getByText('Loading channels…', { exact: true })).toBeVisible();
    await expect(inspector).toHaveCount(0);
    await expect(page.getByRole('main')).not.toContainText('812x1x0');
  } finally {
    release();
  }
  await expect(page.getByText('No channels in state Active.')).toBeVisible();
  await expect(pending).toHaveCount(0);
  await page.goBack();
  await expect(inspector.getByRole('heading', { name: 'Channel 812x1x0' })).toBeVisible();
  await pending.click();
  await expect(page.getByRole('link', { name: 'Pay invoice', exact: true })).toHaveAttribute(
    'href', `/nodes/lnd-lab/operations/${UNRESOLVED_OPERATION_ID}`,
  );
  expect(mutations).toEqual([]);
});

test('a short rail reveals the parent of a deep operation link without moving focus', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 480 });
  await page.goto(`/nodes/lnd-lab/operations/${UNRESOLVED_OPERATION_ID}`);
  const rail = page.getByRole('navigation', { name: 'Node sections' });
  const current = rail.getByRole('link', { name: /Operations.*1 unresolved/ });
  await expect(current).toHaveAttribute('aria-current', 'page');
  await expect(current).toBeInViewport({ ratio: 1 });
  await expect(current).not.toBeFocused();
});

test('a nested operation marks Operations and a former node retains its own identity', async ({ page }) => {
  await page.goto(`/nodes/retired-lnd/operations/${UNRESOLVED_OPERATION_ID}`);
  await expect(page.getByText('This node is not configured', { exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Node' })).toHaveAttribute('title', 'retired-lnd');
  const rail = page.getByRole('navigation', { name: 'Node sections' });
  await expect(rail.locator('[aria-current="page"]')).toHaveText('Operations');
  await expect(rail.getByRole('link')).toHaveText(['Operations', 'Fleet', 'More']);
});
