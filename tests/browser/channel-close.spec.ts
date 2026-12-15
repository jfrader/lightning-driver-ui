import { expect, test } from '@playwright/test';
import { fixture, installSyntheticApi } from './synthetic-api';

const channels = fixture('channels_page');
const channel = channels.items[0];
const first = { ...channel, id: 'channel-0', short_channel_id: '800x1x0' };

for (const [entry, filter] of [['inspector', 'active'], ['palette', 'active'], ['palette', 'all']]) {
  test(`review a page-two channel from the ${entry} (${filter})`, async ({ page }) => {
    const mutations = await installSyntheticApi(page);
    await page.route('**/api/v1/nodes/lnd-lab/channels*', route => {
      const query = new URL(route.request().url()).searchParams;
      const next = query.has('state') ? 'filtered-next' : 'all-next';
      const cursor = query.get('cursor');
      if (cursor && cursor !== next) return route.fulfill({ status: 400 });
      const target = filter === 'all' ? { ...channel, state: 'inactive' } : channel;
      return route.fulfill({ json: { ...channels, items: cursor ? [target] : [first], next_cursor: cursor ? null : next } });
    });
    await page.goto(`/nodes/lnd-lab/channels?state=${filter}`);
    await page.getByRole('button', { name: 'Next page' }).click();
    await page.getByRole('link', { name: /Open channel cccccccc/ }).click();
    const inspector = page.getByRole('complementary', { name: 'Selected channel' });
    await expect(inspector).toBeFocused();
    if (entry === 'inspector') {
      await inspector.getByRole('link', { name: 'Close channel…' }).click();
    } else {
      await page.keyboard.press('Control+k');
      const input = page.getByRole('dialog', { name: 'Go to' }).getByRole('combobox');
      await input.fill(channel.id);
      await input.press('Enter');
    }
    const form = page.getByRole('dialog', { name: 'Close channel', exact: true });
    await form.getByLabel(/^Fee rate/).fill('2');
    expect(mutations).toEqual([]);
    await form.getByRole('button', { name: 'Review close' }).click();
    await expect(page.getByRole('heading', { name: 'Review channel close' })).toBeVisible();
    expect(mutations).toEqual([{ method: 'POST', path: '/nodes/lnd-lab/operations', body: fixture('close_channel_request') }]);
  });
}
