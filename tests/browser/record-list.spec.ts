import { expect, test } from '@playwright/test';
import { scanAccessibility } from './accessibility';
import { fixture, installSyntheticApi } from './synthetic-api';
import { doubleText } from './text-size';

const resources = [
  { path: 'invoices', record: 'invoice', key: 'payment_hash', snapshot: fixture('invoices_page'), identity: 'Synthetic invoice', state: 'Unpaid' },
  { path: 'payments', record: 'payment', key: 'payment_hash', snapshot: fixture('payments_page'), identity: '03444444…444444', state: 'Succeeded' },
  { path: 'onchain', record: 'transaction', key: 'txid', snapshot: fixture('transactions_page'), identity: 'Sent', state: 'Unconfirmed' },
  { path: 'peers', record: 'peer', key: 'pubkey', snapshot: fixture('peers_page'), identity: '03444444…444444', state: 'Connected' },
] as const;

for (const { path, record, key, snapshot, identity, state } of resources) {
  const url = `/nodes/lnd-lab/${path}`;
  const endpoint = `**/api/v1/nodes/lnd-lab/${record}s?*`;
  const id = (key === 'pubkey' ? '02' : '') + 'c'.repeat(64);
  const first = snapshot.items[0];
  const items = [first, { ...first, [key]: id }];
  const chunk = `${record[0].toUpperCase()}${record.slice(1)}Inspector`;

  test(`${record}: keyboard selection, local detail, reload and focus return`, async ({ page }) => {
    await installSyntheticApi(page);
    await page.route(endpoint, route => route.fulfill({ json: { ...snapshot, items } }));
    await page.goto(url);
    const links = page.getByRole('link', { name: new RegExp(`Open ${record} `) });
    await expect(links.first()).toContainText(identity);
    await links.first().press('ArrowDown');
    const selected = links.nth(1);
    await expect(selected).toBeFocused();
    await selected.press('ArrowUp');
    await expect(links.first()).toBeFocused();
    await expect(page).toHaveURL(url);
    await links.first().press('ArrowDown');
    await page.keyboard.press('Enter');
    const inspector = page.getByRole('complementary', { name: `Selected ${record}` });
    await expect(inspector).toBeFocused();
    await expect(page).toHaveURL(`${url}?selected=${id}`);
    await expect(selected).toHaveAttribute('aria-current', 'page');
    await expect(links.first()).not.toHaveAttribute('aria-current');
    const row = selected.locator('xpath=ancestor::*[self::li or self::tr][1]');
    await expect(row).toHaveCSS('box-shadow', /inset/);
    await expect(row.getByText(state, { exact: true }).locator('[data-status-marker]')).toHaveCount(1);
    await expect(inspector.getByRole('heading').first()).toContainText(id.slice(0, 8));
    await expect(inspector.getByText(state, { exact: true })).toBeVisible();
    if (page.viewportSize()?.width === 390) {
      await expect(selected).toBeInViewport({ ratio: 1 });
      await expect(inspector).toBeInViewport({ ratio: 1 });
      const tabs = page.getByRole('navigation', { name: 'Sections', exact: true });
      const sheet = await inspector.boundingBox();
      const link = await selected.boundingBox();
      expect(link!.y + link!.height).toBeLessThanOrEqual(sheet!.y);
      expect(sheet!.y + sheet!.height).toBeCloseTo((await tabs.boundingBox())!.y, 0);
      await page.keyboard.press('Shift+Tab');
      await expect(selected).toBeFocused();
      await links.first().click();
      await expect(links.first()).toHaveAttribute('aria-current', 'page');
      await expect(inspector).toBeFocused();
      await page.goBack();
      await expect(selected).toHaveAttribute('aria-current', 'page');
    }
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(url);
    await expect(selected).toBeFocused();
    await page.goBack();
    await page.reload();
    await expect(selected).toHaveAttribute('aria-current', 'page');
    await expect(inspector.getByText(state, { exact: true })).toBeVisible();
    const scan = await scanAccessibility(page);
    expect(scan.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
    await page.setViewportSize({ width: 320, height: 844 });
    await expect(page.getByRole('navigation', { name: 'Sections', exact: true })).toBeVisible();
    await expect(selected.locator('xpath=ancestor::li[1]')).toBeVisible();
    await expect(inspector.getByText(state, { exact: true })).toBeVisible();
    const phoneFontSize = await selected.evaluate(link => parseFloat(getComputedStyle(link).fontSize));
    await doubleText(page);
    const { fontSize, overflow } = await selected.evaluate(link => ({
      fontSize: parseFloat(getComputedStyle(link).fontSize),
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    expect(fontSize).toBe(phoneFontSize * 2);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(await selected.evaluate(link => {
      const card = link.closest('li')!;
      return card.scrollWidth - card.clientWidth;
    })).toBeLessThanOrEqual(1);
  });

  test(`${record}: failed inspector import stays local; paging retains inert rows`, async ({ page }) => {
    await installSyntheticApi(page);
    let releaseDetail!: () => void;
    let releasePage!: () => void;
    const detail = new Promise<void>(resolve => { releaseDetail = resolve; });
    const next = new Promise<void>(resolve => { releasePage = resolve; });
    await page.route(`**/${chunk}-*.js`, async route => {
      await detail;
      await route.abort();
    });
    await page.route(endpoint, async route => {
      const paging = new URL(route.request().url()).searchParams.has('cursor');
      if (paging) await next;
      await route.fulfill({ json: { ...snapshot, items: paging ? [] : items, next_cursor: paging ? null : 'more' } });
    });
    await page.goto(`${url}?selected=${id}`);
    const inspector = page.getByRole('complementary', { name: `Selected ${record}` });
    await expect(inspector.getByRole('status')).toHaveText(`Loading ${record}…`);
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    releaseDetail();
    await expect(inspector.getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(inspector).toHaveCount(0);
    await expect(page.getByText(`Loading ${record}s…`, { exact: true })).toBeVisible();
    await expect(page.locator('[inert][data-retained="true"] [data-row-primary]')).toHaveCount(2);
    releasePage();
    await expect(page.locator('[data-row-primary]')).toHaveCount(0);
    await page.goto(`${url}?selected=${id.replaceAll('c', 'e')}`);
    await expect(inspector.getByText(`This ${record} is not on the loaded page.`)).toBeVisible();
  });
}

test('phone invoice identity wraps completely with enlarged German text', async ({ page }) => {
  test.skip(page.viewportSize()?.width !== 390);
  await page.setViewportSize({ width: 320, height: 844 });
  await installSyntheticApi(page);
  const snapshot = fixture('invoices_page');
  const description = 'Rechnungsnummer für die Abschlagszahlung der Stromversorgungskosten';
  snapshot.items[0].description = description;
  await page.route('**/api/v1/nodes/lnd-lab/invoices?*', route => route.fulfill({ json: snapshot }));
  await page.goto('/nodes/lnd-lab/invoices');
  const identity = page.getByRole('link', { name: new RegExp(description) }).getByText(description);
  await expect(identity).toBeVisible();
  await doubleText(page);
  expect(await identity.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const box = element.getBoundingClientRect();
    return [...range.getClientRects()].every(rect =>
      rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= box.bottom + 1);
  })).toBe(true);
});
