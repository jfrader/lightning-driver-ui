import { expect, test } from '@playwright/test';
import { UNRESOLVED_OPERATION_ID, fixture, installSyntheticApi, operation, syntheticChannels } from './synthetic-api';
import { expectNoHorizontalOverflow } from './support';
import { doubleText } from './text-size';
import { scanAccessibility } from './accessibility';

const OPERATION_PATH = `/nodes/lnd-lab/operations/${UNRESOLVED_OPERATION_ID}`;
const SIZES = [
  { width: 390, height: 844 },
  { width: 768, height: 900 },
  { width: 1440, height: 900 },
];

test('historical-node navigation has usable phone targets and still opens the journal and fleet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSyntheticApi(page);
  const formerId = 'retired-lnd';
  const former = operation('pay_invoice', 'unknown', 'reconciling');
  former.node_id = formerId;
  former.review.node.node_id = formerId;
  await page.route(`**/api/v1/nodes/${formerId}/operations**`, route => route.fulfill({
    json: new URL(route.request().url()).pathname.endsWith(former.id)
      ? former
      : { ...fixture('operations_page'), node_id: formerId, network: 'regtest', next_cursor: null, items: [former] },
  }));
  for (const enlarged of [false, true]) {
    await page.goto(`/nodes/${formerId}/operations/${former.id}`);
    await expect(page.getByText('This node is not configured', { exact: true })).toBeVisible();
    if (enlarged) await doubleText(page);
    // The content owns the recovery actions; the phone tab bar also has a Fleet destination.
    const content = page.locator('#content');
    for (const name of ['Operation history', 'Fleet']) {
      const action = content.getByRole('link', { name, exact: true });
      const box = await action.boundingBox();
      if (!box) throw new Error('Missing historical-node action');
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await content.getByRole('link', { name: 'Operation history', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Operations', exact: true })).toBeVisible();
    await content.getByRole('link', { name: 'Fleet', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Fleet', exact: true })).toBeVisible();
  }
});

for (const path of ['/nodes/lnd-lab/channels?selected=channel-synthetic-remainder', '/nodes/lnd-lab/operations', OPERATION_PATH]) {
  test(`${path} has no horizontal overflow at 390, 768 and 1440`, async ({ page }) => {
    await installSyntheticApi(page);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await page.goto(path);
      await expect(page.getByRole('main')).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoHorizontalOverflow(page);
    }
  });
}

test('liquidity bars match the exact fixture ratios, remainder included, and none is drawn without balances', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/channels');
  const [plain, opening, withRemainder] = syntheticChannels();
  const cases = [
    { name: /^Liquidity of channel cccccccc…:0:/, channel: plain },
    { name: /^Liquidity of channel 812x1x0:/, channel: withRemainder },
  ];
  await expect(page.getByRole('img', { name: /^Liquidity of channel/ })).toHaveCount(2);
  await expect(page.getByText('Balances not reported')).toHaveCount(1);
  expect(opening.local_msat).toBeNull();

  for (const { name, channel } of cases) {
    const capacity = BigInt(channel.capacity_sat ?? '0') * 1000n;
    const local = BigInt(channel.local_msat ?? '0');
    const remote = BigInt(channel.remote_msat ?? '0');
    const parts = [local, remote, capacity - local - remote].filter((part) => part > 0n);
    const bar = page.getByRole('img', { name });
    await expect(bar.locator('path.recharts-rectangle')).toHaveCount(parts.length);
    const { frame, widths } = await bar.evaluate((element) => ({
      frame: element.getBoundingClientRect().width,
      widths: Array.from(element.querySelectorAll<SVGGraphicsElement>('path.recharts-rectangle')).map(
        (segment) => segment.getBBox().width,
      ),
    }));
    parts.forEach((part, index) => {
      const expected = Number((part * 1_000_000n) / capacity) / 1_000_000;
      // One pixel of the frame is the tolerance: geometry is a float, the printed amounts are exact.
      expect(Math.abs(widths[index] / frame - expected)).toBeLessThan(1 / frame + 1e-6);
    });
    expect(Math.abs(widths.reduce((sum, width) => sum + width, 0) - frame)).toBeLessThanOrEqual(1);
  }
});

test('the journal leads with outcome and amount before the action on cards and rows', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/operations');
  await expect(page.getByRole('main')).toContainText(/Outcome unknown\s*2,500 sat\s*Pay invoice/);
});

test('a payment leads with its reported outcome, amount and update, then result, timeline and closed review', async ({ page }) => {
  await installSyntheticApi(page);
  const paid = operation('pay_invoice', 'succeeded', 'settled', true);
  paid.result = { ...fixture('pay_invoice_result'), amount_msat: '3330000' };
  paid.updated_at = '2026-10-21T12:00:15Z';
  await page.route(`**/api/v1/nodes/lnd-lab/operations/${paid.id}`, route => route.fulfill({ json: paid }));
  await page.goto(`/nodes/lnd-lab/operations/${paid.id}`);
  const main = page.getByRole('main');
  await expect(main).toContainText(/Paid.*Payment operation.*3,330 sat.*Updated.*12:00:15.*Result.*Routing fee.*Timeline.*Reviewed payment.*Technical details/s);
  await expect(page.getByRole('complementary', { name: 'Node record' })).toBeVisible();
  const review = page.getByRole('button', { name: 'Reviewed payment', expanded: false });
  await review.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Reviewed payment', expanded: true })).toBeVisible();
  await expect(main).toContainText(/Reviewed payment.*2,500 sat/s);
  const { violations } = await scanAccessibility(page);
  expect(violations.filter(item => item.impact === 'critical' || item.impact === 'serious')).toEqual([]);
});

for (const [state, label, tone, next] of [
  ['expired', 'Review expired', 'unknown', 'Start a new review to continue.'],
  ['failed', 'Failed', 'danger', 'Check the failure reason and reviewed action before retrying.'],
  ['dispatching', 'Sending to node', 'info', 'Wait for the node to respond. Do not repeat this action.'],
] as const) {
  test(`${state} gives a next step without claiming a payment`, async ({ page }) => {
    await installSyntheticApi(page);
    const op = operation('pay_invoice', state);
    await page.route(`**/api/v1/nodes/lnd-lab/operations/${op.id}`, route => route.fulfill({ json: op }));
    await page.goto(`/nodes/lnd-lab/operations/${op.id}`);
    await expect(page.getByRole('heading', { name: 'Payment operation' }).locator('..')
      .locator('[data-app-status]').filter({ hasText: label })).toHaveAttribute('data-app-status', tone);
    await expect(page.getByText(next)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Payment operation' }).locator('..')).not.toContainText('Paid');
  });
}

test('a payment reference is not evidence of settlement', async ({ page }) => {
  await installSyntheticApi(page);
  const op = operation('pay_invoice', 'unknown', 'reconciling', true);
  await page.route(`**/api/v1/nodes/lnd-lab/operations/${op.id}`, route => route.fulfill({ json: op }));
  await page.goto(`/nodes/lnd-lab/operations/${op.id}`);
  await expect(page.getByText('Outcome unknown', { exact: true })).toHaveAttribute('data-app-status', 'unknown');
  const result = page.getByRole('region', { name: 'Result', exact: true });
  await expect(result).toContainText('Payment amount');
  await expect(result).not.toContainText(/paid/i);
});

test('the operation timeline says what was not recorded or not observed', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto(OPERATION_PATH);
  const timeline = page.getByRole('list', { name: 'Operation timeline' });
  await expect(timeline.getByRole('listitem')).toHaveCount(6);
  await expect(timeline.getByRole('listitem').nth(0)).toContainText('Review created');
  await expect(timeline.getByRole('listitem').nth(0)).toContainText('12:00:00 UTC');
  await expect(timeline.getByRole('listitem').nth(1)).toContainText('Time not recorded');
  await expect(timeline.getByRole('listitem').nth(2)).toContainText('Time not recorded');
  await expect(timeline.getByRole('listitem').nth(4)).toContainText('12:00:30 UTC');
  await expect(timeline.getByRole('listitem').nth(5)).toContainText('Not observed yet');
  await expect(timeline.getByText('Time not recorded').first()).toHaveCSS('font-style', 'normal');
  await expect(timeline.getByText('Not observed yet').first()).toHaveCSS('font-style', 'normal');
  await expect(page.locator('[data-app-status="unknown"]').filter({ hasText: 'Outcome unknown' }).first()).toBeVisible();
  await expect(page.getByText(/Do not pay this invoice again/)).toBeVisible();
});

test('an unresolved operation offers no retry, payment or confirmation control', async ({ page }) => {
  const requests = await installSyntheticApi(page);
  await page.goto(OPERATION_PATH);
  await expect(page.getByRole('heading', { name: 'Payment operation' })).toBeVisible();
  const buttons = await page.getByRole('main').getByRole('button').allTextContents();
  for (const name of buttons) {
    if (name !== 'Reviewed payment') expect(name).not.toMatch(/pay|retry|again|confirm|passkey|resend/i);
  }
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+Enter');
  expect(requests.filter((request) => request.path.includes('/operations'))).toEqual([]);
});

test('attention items open the operation detail directly', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await page.getByRole('region', { name: 'Needs attention' }).getByRole('link', { name: 'View operation' }).click();
  await expect(page).toHaveURL(new RegExp(`${OPERATION_PATH}$`));
  await expect(page.getByRole('heading', { name: 'Payment operation' })).toBeVisible();
});
