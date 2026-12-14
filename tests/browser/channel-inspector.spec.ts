import { expect, test } from '@playwright/test';
import { scanAccessibility } from './accessibility';
import { fixture, installSyntheticApi, syntheticChannels } from './synthetic-api';
import { doubleText } from './text-size';

const path = '/nodes/lnd-lab/channels';
const selected = syntheticChannels()[2];

test('arrows move focus only, Enter inspects the row and Escape restores focus and scroll', async ({ page }) => {
  await installSyntheticApi(page);
  if (test.info().project.name === 'desktop-1280') await page.setViewportSize({ width: 1440, height: 900 });
  const snapshot = fixture('channels_page');
  snapshot.items = Array.from({ length: 30 }, (_, index) => ({ ...snapshot.items[0], id: `channel-${index}` }));
  await page.route('**/api/v1/nodes/lnd-lab/channels?*', route => route.fulfill({ json: snapshot }));
  await page.goto(`${path}?state=active`);
  const links = page.getByRole('link', { name: /^Open channel / });
  const row = links.nth(15);
  await row.focus();
  await page.keyboard.press('ArrowDown');
  await expect(links.nth(16)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(row).toBeFocused();
  await expect(page).not.toHaveURL(/selected=/);
  const scroll = await page.evaluate(() => window.scrollY);
  expect(scroll).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  const inspector = page.getByRole('complementary', { name: 'Selected channel' });
  await expect(inspector).toBeFocused();
  await expect(page).toHaveURL(/state=active&selected=channel-15/);
  await expect(row).toHaveAttribute('aria-current', 'page');
  await expect(links.and(page.locator('[aria-current]'))).toHaveCount(1);
  const paint = await row.evaluate(element => {
    const style = getComputedStyle(element.closest('li,tr')!);
    return { background: style.backgroundColor, edge: style.boxShadow };
  });
  expect(paint.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(paint.edge).toContain('inset');
  await expect(inspector.getByText('Spendable')).toBeVisible();
  await expect(inspector).toBeInViewport();
  if (page.viewportSize()?.width === 1440) {
    const table = await page.getByRole('table', { name: 'Channels' }).boundingBox();
    const panel = await inspector.boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(table!.x + table!.width);
  }
  await page.keyboard.press('Escape');
  await expect(inspector).toHaveCount(0);
  await expect(page).toHaveURL(/\?state=active$/);
  await expect(row).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
});

test('paging closes the inspector and leaves the previous channel inert under the loading label', async ({ page }) => {
  await installSyntheticApi(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/v1/nodes/lnd-lab/channels?*', async route => {
    const next = new URL(route.request().url()).searchParams.has('cursor');
    if (next) await gate;
    await route.fulfill({ json: {
      ...fixture('channels_page'), items: next ? [] : [selected], next_cursor: next ? null : 'more',
    } });
  });
  await page.goto(`${path}?selected=${selected.id}`);
  await expect(page.getByText('Spendable')).toBeVisible();
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('complementary', { name: 'Selected channel' })).toHaveCount(0);
  await expect(page.getByText('Loading channels…', { exact: true })).toBeVisible();
  await expect(page.locator('[inert][data-retained="true"]')).toContainText('812x1x0');
  release();
  await expect(page.getByText('No channels on this node.')).toBeVisible();
  await expect(page).not.toHaveURL(/selected=/);
});

test('selection survives reload, exposes exact IDs on demand, and Back restores the previous selection', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await installSyntheticApi(page);
  await page.goto(`${path}?selected=absent`);
  const inspector = page.getByRole('complementary', { name: 'Selected channel' });
  const absent = inspector.getByText('This channel is not on the loaded page.');
  await expect(absent).toBeVisible();
  const link = page.getByRole('link', { name: /^Open channel 812x1x0/ });
  await link.click();
  await expect(page).toHaveURL(`${path}?selected=${selected.id}`);
  await page.goBack();
  await expect(absent).toBeVisible();
  await page.goForward();
  await expect(link).toHaveAttribute('aria-current', 'page');
  await page.reload();
  await expect(inspector.getByRole('heading', { name: 'Channel 812x1x0' })).toBeVisible();
  await expect(inspector.getByText('Active', { exact: true })).toBeVisible();
  const copy = inspector.getByRole('button', { name: 'Copy channel id', exact: true });
  await expect(copy).toBeHidden();
  await inspector.getByRole('button', { name: 'Technical details' }).click();
  await copy.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(selected.id);
  await inspector.getByRole('button', { name: 'Hide' }).click();
  await expect(link).toBeFocused();
});

for (const fail of [false, true]) {
  test(`inspector chunk ${fail ? 'failure' : 'loading'} stays local to the selected channel`, async ({ page }) => {
    await installSyntheticApi(page);
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/ChannelInspector-*.js', async route => {
      await gate;
      return fail ? route.abort() : route.continue();
    });
    await page.goto(path);
    const links = page.getByRole('link', { name: /^Open channel / });
    await links.last().click();
    const inspector = page.getByRole('complementary', { name: 'Selected channel' });
    await expect(inspector.getByRole('status')).toHaveText('Loading channel…');
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    await expect(links.first()).toBeEnabled();
    release();
    await expect(fail ? inspector.getByRole('alert') : inspector.getByText('Spendable')).toBeVisible();
    await expect(links).toHaveCount(3);
    await page.keyboard.press('Escape');
    await expect(links.last()).toBeFocused();
  });
}

test('the phone sheet leaves list context, clears the tabs and keeps the key collapsible', async ({ page }) => {
  await installSyntheticApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(path);
  const key = page.getByRole('list', { name: 'Liquidity key' });
  await expect(key).toBeHidden();
  await page.getByRole('button', { name: 'Liquidity', exact: true }).click();
  await expect(key).toBeVisible();
  await page.getByRole('link', { name: /^Open channel 812x1x0/ }).click();
  const sheet = page.getByRole('complementary', { name: 'Selected channel' });
  await expect(sheet.getByText('Spendable')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Channels' })).toBeInViewport();
  await expect(sheet).toBeInViewport({ ratio: 0.95 });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const result = await scanAccessibility(page);
  expect(result.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await doubleText(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
