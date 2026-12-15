import { expect, test } from '@playwright/test';
import { fixture, installSyntheticApi, syntheticChannels } from './synthetic-api';

const peer = fixture('peers_page').items[0];
const disconnected = { ...peer, pubkey: `02${'a'.repeat(64)}`, connected: false };
const [channel, opening] = syntheticChannels();

for (const entry of [
  {
    record: 'channel', id: channel.id, row: /Open channel cccccccc/, action: 'Close channel',
    label: 'Close channel cccccccc…:0…', route: 'close', review: 'Review channel close',
    request: fixture('close_channel_request'),
    missing: 'absent', ineligible: opening.id, state: 'Opening',
  },
  {
    record: 'peer', id: peer.pubkey, row: /Open peer 03444444/, action: 'Disconnect peer',
    label: 'Disconnect peer 03444444…444444…', route: 'disconnect', review: 'Review disconnect',
    request: fixture('disconnect_peer_request'),
    missing: `03${'b'.repeat(64)}`, ineligible: disconnected.pubkey, state: 'Disconnected',
  },
]) {
  const path = `/nodes/lnd-lab/${entry.record}s`;

  test(`${entry.action} identifies the inspected record and waits for explicit review`, async ({ page }) => {
    const mutations = await installSyntheticApi(page);
    await page.goto(path);
    const row = page.getByRole('link', { name: entry.row });
    await expect(row).toBeVisible();
    const palette = page.getByRole('dialog', { name: 'Go to' });
    await page.keyboard.press('Control+k');
    await expect(palette.getByRole('option', { name: 'Open channel…', exact: true })).toBeVisible();
    await expect(palette.getByRole('option', { name: new RegExp(`^${entry.action}`) })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await row.click();
    await expect(page.getByRole('complementary', { name: `Selected ${entry.record}` })).toBeFocused();
    await page.keyboard.press('Meta+k');
    const input = palette.getByRole('combobox');
    await input.fill(entry.id);
    await expect(palette.getByRole('option', { selected: true })).toHaveAccessibleName(entry.label);
    await input.press('Enter');

    const form = page.getByRole('dialog', { name: entry.action, exact: true });
    await expect(form).toBeVisible();
    const filter = entry.record === 'channel' ? 'state=active&' : '';
    await expect(page).toHaveURL(`${path}/${entry.id}/${entry.route}?${filter}selected=${entry.id}`);
    if (entry.record === 'channel') {
      const fee = form.getByLabel(/^Fee rate/);
      await fee.fill('2');
      expect(mutations).toEqual([]);
      await fee.press('Enter');
    } else {
      await expect(form.getByTitle(entry.id)).toHaveText(entry.id);
      expect(mutations).toEqual([]);
      await form.getByRole('button', { name: 'Disconnect peer…' }).click();
    }
    await expect(page.getByRole('heading', { name: entry.review })).toBeVisible();
    expect(mutations).toEqual([{ method: 'POST', path: '/nodes/lnd-lab/operations', body: entry.request }]);
  });

  test(`${entry.action} is absent for missing and ineligible selections`, async ({ page }) => {
    await installSyntheticApi(page);
    if (entry.record === 'peer') {
      const peers = fixture('peers_page');
      peers.items.push(disconnected);
      await page.route('**/api/v1/nodes/lnd-lab/peers*', route => route.fulfill({ json: peers }));
    }
    for (const id of [entry.missing, entry.ineligible]) {
      const filter = entry.record === 'channel' ? 'state=all&' : '';
      await page.goto(`${path}?${filter}selected=${id}`);
      const inspector = page.getByRole('complementary', { name: `Selected ${entry.record}` });
      await expect(inspector).toContainText(id === entry.missing ? 'not on the loaded page' : entry.state);
      await page.keyboard.press('Control+k');
      const palette = page.getByRole('dialog', { name: 'Go to' });
      await expect(palette.getByRole('option', { name: 'Open channel…', exact: true })).toBeVisible();
      await expect(palette.getByRole('option', { name: new RegExp(`^${entry.action}`) })).toHaveCount(0);
    }
  });
}
