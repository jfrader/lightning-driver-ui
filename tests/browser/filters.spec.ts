import { expect, test } from '@playwright/test';
import { fixture, installSyntheticApi } from './synthetic-api';

test('Channels defaults to Active, resets paging on All and respects closed links', async ({ page }) => {
  await installSyntheticApi(page);
  const path = '/nodes/lnd-lab/channels';
  const channels = fixture('channels_page');
  const filter = page.getByRole('combobox', { name: 'State', exact: true });
  const reads: URLSearchParams[] = [];
  await page.route(`**/api/v1${path}?*`, route => {
    const query = new URL(route.request().url()).searchParams;
    reads.push(query);
    return route.fulfill({ json: {
      ...channels, items: query.get('state') === 'active' ? channels.items : [],
      next_cursor: query.has('cursor') ? null : 'more',
    } });
  });

  await page.goto(path);
  await expect(filter).toHaveText('Active');
  await page.getByRole('button', { name: 'Next page' }).click();
  expect(reads[0].get('state')).toBe('active');
  await expect(page).toHaveURL(/cursor=more/);
  await filter.click();
  await page.getByRole('option', { name: 'All', exact: true }).click();
  await expect(page).toHaveURL(`${path}?state=all`);
  await expect(filter).toHaveText('All');
  await expect(page.getByText('No channels on this node.')).toBeVisible();
  expect(reads.at(-1)?.has('state')).toBe(false);
  expect(reads.at(-1)?.has('cursor')).toBe(false);

  await filter.click();
  await page.getByRole('option', { name: 'Active', exact: true }).click();
  await expect(page).toHaveURL(`${path}?state=active`);
  await expect(filter).toHaveText('Active');
  await expect(page.locator('a[data-row-primary]').first()).toBeVisible();

  await page.goto(`${path}?state=closed`);
  await expect(filter).toHaveText('Closed');
  await expect(page.getByText('No channels in state Closed.')).toBeVisible();
  expect(reads.at(-1)?.get('state')).toBe('closed');
});

/**
 * A filter menu is a popover: it must paint above the sticky table header and its options must take
 * the click, not the header underneath. The State filter's first options sat behind the header.
 */
test('filter options sit above the sticky header and apply the filter', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/payments');
  await expect(page.getByRole('main')).toBeVisible();
  await page.waitForLoadState('networkidle');

  const filter = page.getByRole('combobox', { name: 'State' });
  await filter.click();
  const options = page.getByRole('listbox').getByRole('option');
  const count = await options.count();
  expect(count).toBeGreaterThan(1);

  for (let index = 0; index < count; index += 1) {
    const box = await options.nth(index).boundingBox();
    expect(box, `option ${index} has a box`).not.toBeNull();
    const hitsOption = await page.evaluate(
      ({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest('[role="option"]')),
      { x: (box?.x ?? 0) + 8, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 },
    );
    expect(hitsOption, `option ${index} is covered by the table header`).toBe(true);
  }

  await page.getByRole('option', { name: 'Pending', exact: true }).click();
  await expect(filter).toHaveText('Pending');
  await expect(page).toHaveURL(/status=pending/);
});
