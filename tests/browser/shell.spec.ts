import { expect, test, type Page } from '@playwright/test';
import { fixture, installSyntheticApi } from './synthetic-api';
import { expectNoHorizontalOverflow, isPhone } from './support';
import { doubleText } from './text-size';


test('@layout phone section links scroll only horizontally and reveal keyboard focus', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone-390', 'phone sibling navigation only');
  await installSyntheticApi(page);
  const node = fixture('node_lnd');
  const monitoringNode = {
    ...node,
    read_availability: {
      ...node.read_availability,
      watchtower_client: { enabled: true, reason: null },
      watchtower_server: { enabled: true, reason: null },
    },
  };
  await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: monitoringNode }));
  await page.goto('/nodes/lnd-lab/channels');
  const strip = page.getByRole('navigation', { name: 'Network', exact: true });
  await expect(strip).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const geometry = await strip.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      overflowX: style.overflowX,
      overflowY: style.overflowY,
      scrollbarWidth: style.scrollbarWidth,
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
    };
  });
  console.log('Phone section links:', geometry);
  await page.screenshot({ path: testInfo.outputPath('phone-section-links-390.png') });
  expect.soft(geometry.overflowX).toBe('auto');
  expect.soft(geometry.overflowY).toBe('hidden');
  expect.soft(geometry.scrollbarWidth).toBe('none');
  expect.soft(geometry.scrollWidth).toBeGreaterThan(geometry.clientWidth);
  expect.soft(geometry.scrollHeight).toBe(geometry.clientHeight);
  await expect(strip.getByRole('link', { name: 'Channels', exact: true })).toHaveAttribute('aria-current', 'page');
  const links = await strip.getByRole('link').all();
  await links[0].focus();
  await page.keyboard.press('Shift+Tab');
  for (const [index, link] of links.entries()) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    const focus = await link.evaluate(element => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const row = element.parentElement!.getBoundingClientRect();
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
        outlineOffset: parseFloat(style.outlineOffset),
        outlineColor: style.outlineColor,
        revealed: box.left >= row.left && box.right <= row.right && box.top >= row.top && box.bottom <= row.bottom,
      };
    });
    expect(focus.outlineStyle).toBe('solid');
    expect(focus.outlineWidth).toBeGreaterThan(0);
    expect(focus.outlineOffset + focus.outlineWidth).toBeLessThanOrEqual(0);
    expect(focus.outlineColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(focus.revealed).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`phone-section-focus-${index}-390.png`) });
  }
  await page.keyboard.press('Tab');
  expect(await strip.evaluate(element => element.contains(document.activeElement))).toBe(false);
});

test('@layout missing-node recovery is touch-sized and opens the fleet', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await installSyntheticApi(page);
  for (const enlarged of [false, true]) {
    await page.goto('/nodes/unconfigured-synthetic-node');
    await expect(page.getByRole('heading', { name: 'Node not found', exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Sections', exact: true }).getByRole('link', { name: /^(Overview|Wallet|Channels)$/ })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Sections', exact: true }).getByRole('link', { name: 'Fleet', exact: true })).toBeVisible();
    if (enlarged) await doubleText(page);
    const recovery = page.getByRole('link', { name: 'Open fleet', exact: true });
    const box = await recovery.boundingBox();
    if (!box) throw new Error('Missing node recovery geometry');
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await recovery.click();
    await expect(page.getByRole('heading', { name: 'Fleet', exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Sections', exact: true }).getByRole('link', { name: /^(Overview|Wallet|Channels)$/ })).toHaveCount(0);
  }
});

test('phone node choices have usable targets and keyboard selection reaches the fleet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  const chooser = page.getByRole('combobox', { name: 'Node' });
  await chooser.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'All nodes', exact: true })).toBeVisible();
  for (const option of await page.getByRole('option').all()) {
    const box = await option.boundingBox();
    if (!box) throw new Error('Missing node choice geometry');
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Fleet', exact: true })).toBeVisible();
});

test('@layout enlarged Lightning header controls remain separate and quick actions show their full labels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await installSyntheticApi(page);
  const node = { ...fixture('node_lnd'), unresolved_operation_count: '9007199254740993' };
  await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: node }));
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'Balances', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '1 unresolved operation', exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await doubleText(page);
  const chooser = page.getByRole('combobox', { name: 'Node' });
  await expect(chooser).toHaveAttribute('title', 'LND lab · Regtest');
  const unresolved = page.getByRole('button', { name: '1 unresolved operation', exact: true });
  await expectNoHorizontalOverflow(page, 1);
  const first = await chooser.boundingBox();
  const second = await unresolved.boundingBox();
  await page.screenshot({ path: test.info().outputPath('enlarged-header-320.png') });
  if (!first || !second) throw new Error('Missing header control geometry');
  expect(first.x + first.width <= second.x || second.x + second.width <= first.x || first.y + first.height <= second.y || second.y + second.height <= first.y, 'header targets must not overlap').toBe(true);
  const chooserHit = await chooser.evaluate((element) => {
    const r = element.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit === element || element.contains(hit);
  });
  expect(chooserHit).toBe(true);
  for (const control of [unresolved, page.getByRole('button', { name: 'Pay invoice', exact: true }), page.getByRole('button', { name: 'Receive', exact: true })]) {
    await control.scrollIntoViewIfNeeded();
    const usable = await control.evaluate(element => {
      const r = element.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      return (hit === element || element.contains(hit)) && text.left >= r.left - 1 && text.right <= r.right + 1 && text.top >= r.top - 1 && text.bottom <= r.bottom + 1;
    });
    expect(usable, await control.textContent() ?? 'control').toBe(true);
  }
});

test('@layout keyboard-focused phone actions stay visible inside the sheet at enlarged text size', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/invoices/new');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Create invoice', exact: true })).toBeVisible();
  await doubleText(page);
  const submit = page.getByRole('dialog').getByRole('button', { name: 'Create invoice', exact: true });
  for (let step = 0; step < 20 && !await submit.evaluate(el => el === document.activeElement); step++) {
    await page.keyboard.press('Tab');
    await expect.poll(async () => page.evaluate(() => {
      const el = document.activeElement;
      if (!el?.closest('dialog') || !el.matches('a,button,input,select,textarea')) return true;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return r.top >= 0 && r.bottom <= innerHeight && (hit === el || el.contains(hit));
    })).toBe(true);
  }
  await expect(submit).toBeFocused();
  const action = await submit.boundingBox();
  if (!action) throw new Error('Missing focused control geometry');
  expect(action.y + action.height, 'tab navigation must reveal the entire focused action').toBeLessThanOrEqual(page.viewportSize()!.height);
});

test('@layout enlarged desktop preferences stay inside the rail instead of covering the workspace', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/invoices');
  await expect(page.getByRole('heading', { name: 'Invoices', exact: true })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'Display unit' })).toBeVisible();
  await expect(page.getByRole('button', { name: '1 unresolved operation', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Go to/ })).toBeVisible();
  await doubleText(page);
  const rail = await page.getByRole('complementary', { name: 'Node and sections' }).boundingBox();
  if (!rail) throw new Error('Missing rail geometry');
  const controls = [...await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio').all(), page.getByRole('button', { name: 'Sign out' })];
  for (const control of controls) {
    const box = await control.boundingBox();
    if (!box) throw new Error('Missing rail control');
    expect.soft(box.x + box.width, await control.textContent() ?? 'rail control').toBeLessThanOrEqual(rail.x + rail.width);
  }
  // The segmented control grows with doubled text; its segments' ink box runs a couple of pixels
  // past the line box, so assert the control's hit area and height rather than per-segment text.
  const unit = page.getByRole('radiogroup', { name: 'Display unit' });
  const unitHit = await unit.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return (hit === element || element.contains(hit)) && box.height >= 44;
  });
  expect.soft(unitHit, 'display unit control at 200% text').toBe(true);
  const stripControls = [
    page.getByRole('button', { name: '1 unresolved operation', exact: true }),
    page.getByRole('button', { name: /^Go to/ }),
  ];
  for (const control of stripControls) {
    const usable = await control.evaluate(element => {
      const box = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = range.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return (hit === element || element.contains(hit)) && text.left >= box.left - 1 && text.right <= box.right + 1 && text.top >= box.top - 1 && text.bottom <= box.bottom + 1;
    });
    expect.soft(usable, await control.textContent() ?? 'strip control').toBe(true);
  }
});

for (const path of ['/nodes/lnd-lab', '/nodes/lnd-lab/payments', '/nodes/lnd-lab/channels', '/fleet']) {
  test(`${path} has no horizontal overflow`, async ({ page }) => {
    await installSyntheticApi(page);
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectNoHorizontalOverflow(page);
  });
}

test('the phone sheet primary action is unobscured when scrolled to the end', async ({ page }) => {
  test.skip(!isPhone(page), 'phone shell only');
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/invoices/new');
  const submit = page.getByRole('dialog').getByRole('button', { name: 'Create invoice', exact: true });
  await expect(submit).toBeVisible();
  await submit.scrollIntoViewIfNeeded();
  const action = await submit.boundingBox();
  if (!action) throw new Error('Missing geometry');
  expect(action.y + action.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(await submit.evaluate(element => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return hit === element || element.contains(hit);
  })).toBe(true);
});

test('the palette opens with the keyboard, traps focus and returns it on close', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();

  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Go to' });
  await expect(dialog).toBeVisible();
  if (isPhone(page)) {
    const options = await dialog.getByRole('option').evaluateAll(elements => elements.map(element => {
      const { width, height } = element.getBoundingClientRect();
      return { width, height };
    }));
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) {
      expect(option.width).toBeGreaterThanOrEqual(44);
      expect(option.height).toBeGreaterThanOrEqual(44);
    }
  }
  // Native modal dialog: the page behind is inert, so Tab stays in the dialog or goes to the
  // browser's own UI (activeElement = body); it never reaches a page control.
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press('Tab');
    const escaped = await dialog.evaluate(
      (element) => document.activeElement !== document.body && !element.contains(document.activeElement),
    );
    expect(escaped).toBe(false);
  }

  const input = dialog.getByRole('combobox', { name: 'Go to', exact: true });
  await input.fill('invoices');
  await expect(dialog.getByRole('option')).toHaveText(['Invoices', 'Pay invoice…', 'Create invoice…']);
  await expect(dialog.getByRole('status')).toHaveText('3 results');
  await input.press('ArrowDown');
  await expect(dialog.getByRole('option', { name: 'Pay invoice…', exact: true })).toHaveAttribute('aria-selected', 'true');
  await input.fill('invoice lightning');
  await expect(dialog.getByRole('option')).toHaveText(['Pay invoice…']);
  await input.fill('zzzzzzzz');
  await expect(dialog.getByRole('option')).toHaveCount(0);
  await expect(dialog.getByRole('status')).toHaveText('0 results');
  await input.clear();
  for (const edge of ['End', 'Home']) {
    await input.press(edge);
    const active = dialog.getByRole('option', { selected: true });
    await expect(active).toBeInViewport();
    const option = await active.boundingBox();
    const list = await dialog.getByRole('listbox').boundingBox();
    expect(option).not.toBeNull();
    expect(list).not.toBeNull();
    expect(option!.y).toBeGreaterThanOrEqual(list!.y);
    expect(option!.y + option!.height).toBeLessThanOrEqual(list!.y + list!.height + 1);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(skip).toBeFocused();
});

/** Page navigation must not capture the root; appearance changes still may. */
async function recordViewTransitions(page: Page) {
  await page.addInitScript(() => {
    const calls: string[] = [];
    Object.assign(window, { __viewTransitions: calls });
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((options?: StartViewTransitionOptions) => {
      calls.push(window.location.pathname);
      return start(options);
    }) as typeof document.startViewTransition;
  });
  return () => page.evaluate(() => (window as unknown as { __viewTransitions: string[] }).__viewTransitions);
}

async function changeScreen(page: Page) {
  const nav = isPhone(page) ? 'Sections' : 'Node sections';
  await page.getByRole('navigation', { name: nav }).getByRole('link', { name: 'Channels' }).click();
  await expect(page).toHaveURL(/\/channels(?:\?state=active)?$/);
}

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`page loading transitions only the body with reduced motion ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const viewTransitions = await recordViewTransitions(page);
    await installSyntheticApi(page);
    let release!: () => void;
    const ready = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/v1/nodes/lnd-lab/channels*', async route => {
      await ready;
      await route.fallback();
    });
    await page.goto('/nodes/lnd-lab');
    const identity = page.getByRole('heading', { name: 'LND lab' });
    await expect(identity).toBeVisible();
    const original = await identity.elementHandle();
    await changeScreen(page);
    const heading = page.getByRole('heading', { name: 'Channels', exact: true });
    await expect(heading).toBeVisible();
    await expect(page.getByTestId('page-cursor')).toBeVisible();
    await expect(page.getByTestId('page-body')).toHaveAttribute('aria-busy', 'true');
    expect(await original!.evaluate(element => element.isConnected)).toBe(true);
    const pendingBox = await identity.boundingBox();
    expect(await heading.evaluate(element => !!element.closest('[inert], [aria-busy="true"]'))).toBe(false);
    const body = page.getByTestId('page-body').locator(':scope > :first-child');
    await expect(body).toHaveAttribute('inert', '');
    expect(await body.evaluate(element => getComputedStyle(element).transitionProperty)).toBe(reducedMotion === 'reduce' ? 'none' : 'opacity');
    await expect(body).toHaveCSS('transition-duration', reducedMotion === 'reduce' ? '0s' : '0.18s');
    if (reducedMotion !== 'reduce') await expect(body).toHaveCSS('transition-timing-function', 'cubic-bezier(0.2, 0, 0, 1)');
    expect(await page.getByTestId('page-cursor').evaluate(element => getComputedStyle(element).animationName === 'none')).toBe(reducedMotion === 'reduce');
    expect(await viewTransitions()).toEqual([]);
    const entrances = await body.evaluateHandle(element => {
      const durations: string[] = [];
      element.addEventListener('animationstart', event => {
        if (event.target === element) durations.push(getComputedStyle(element).animationDuration);
      });
      return durations;
    });
    release();
    await expect(page.getByTestId('page-cursor')).toHaveCount(0);
    expect(await entrances.jsonValue()).toEqual(reducedMotion === 'reduce' ? [] : ['0.18s']);
    await expect(body).toHaveCSS('opacity', '1');
    await expect(body).not.toHaveAttribute('inert', '');
    await expect(page.getByTestId('page-body')).toHaveAttribute('aria-busy', 'false');
    expect(await identity.boundingBox()).toEqual(pendingBox);
  });
}

test('switching theme keeps the route, the unit and the session', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('heading', { name: 'LND lab' })).toBeVisible();
  if (isPhone(page)) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'More' }).click();
  }
  await page.getByRole('radiogroup', { name: 'Display unit' }).getByRole('radio', { name: 'BTC' }).click();
  const url = page.url();

  await page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name: 'Light' }).click();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(page.url()).toBe(url);
  await expect(page.getByRole('radiogroup', { name: 'Display unit' }).getByRole('radio', { name: 'BTC' })).toBeChecked();
  const stored = await page.evaluate(() => Object.keys(window.localStorage).sort());
  expect(stored).toEqual(['lightning-driver.last-node-id', 'lightning-driver.theme']);
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
});

test.describe('operational header', () => {
  test.use({ locale: 'de-DE' });

  test('@layout long node context and actions occupy at most two rows', async ({ page }) => {
    const phone = isPhone(page);
    await installSyntheticApi(page);
    const node = fixture('node_lnd');
    const summary = {
      ...node, label: 'Frankfurt regional Lightning settlement node for merchant payments',
      unresolved_operation_count: '1234',
      status: { ...node.status, stale: true, block_height: '1234567', status: 'auth_error' },
    };
    await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: summary }));
    await page.goto('/nodes/lnd-lab');
    await expect(page.getByRole('heading', { name: 'Balances', exact: true })).toBeVisible();
    const live = page.getByRole('button', { name: '1 unresolved operation', exact: true });
    const money = page.getByRole('button', { name: 'Send and receive', exact: true });
    await expect(live).toBeVisible();
    await expect(money).toHaveText('Send and receive');
    const link = page.getByRole('link', { name: 'Unresolved operations: 1.234' });
    const facts = page.getByRole('list', { name: 'Node status' });
    if (phone) {
      await expect(link).toBeVisible();
    } else {
      await expect(link).toHaveCount(0);
      await expect(page.getByRole('complementary').getByText('1.234', { exact: true })).toBeVisible();
      await expect(facts.getByRole('listitem')).toHaveText(['Writable', /Credentials rejected/, 'Block 1.234.567', /Stale.*Observed.*vor/]);
    }
    const items = phone
      ? [page.getByRole('combobox', { name: 'Node' }), live, money]
      : [...await facts.getByRole('listitem').all(), live, money,
        page.getByRole('radiogroup', { name: 'Display unit' }), page.getByRole('button', { name: /Go to/ })];
    await page.evaluate(() => document.fonts.ready);
    const boxes = await Promise.all(items.map(item => item.evaluate(element => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom };
    })));
    const rows = boxes.filter((box, i) => i === 0 || box.top >= boxes[i - 1].bottom);
    expect(rows.length).toBeLessThanOrEqual(2);
    for (const [i, box] of boxes.entries()) {
      if (i && box.top < boxes[i - 1].bottom) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right);
    }
    await expectNoHorizontalOverflow(page, 1);
  });
});

test('unobserved node reports missing facts without borrowing the last node on More', async ({ page }) => {
  test.skip(isPhone(page), 'desktop status strip');
  await installSyntheticApi(page);
  const node = fixture('node_lnd');
  await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: {
    ...node, read_only: true, status: { ...node.status, status: 'offline', observed_at: null, block_height: null },
  } }));
  await page.goto('/nodes/lnd-lab/payments');
  const facts = page.getByRole('list', { name: 'Node status' });
  await expect(facts.getByRole('listitem')).toHaveText(['Read-only', 'Offline', 'Block not reported', 'Never observed']);
  await page.getByRole('link', { name: 'More', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'More', exact: true })).toBeVisible();
  await expect(facts).toHaveCount(0);
});

test('@layout every status strip control shares one height and baseline', async ({ page }) => {
  await installSyntheticApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/nodes/lnd-lab');
  await expect(page.getByRole('button', { name: '1 unresolved operation', exact: true })).toBeVisible();
  const controls = page.evaluate(() => {
    const strip = [...document.querySelectorAll('div')].find((element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return style.position === 'sticky' && box.top <= 1 && box.height < 120;
    });
    if (!strip) return [];
    return [...strip.querySelectorAll('button, a, [role="radiogroup"]')]
      // Segment options live inside the radiogroup; the control itself is what must line up.
      .filter((element) => element.getAttribute('role') === 'radiogroup' || !element.closest('[role="radiogroup"]'))
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.height >= 18)
      .map((box) => ({ height: Math.round(box.height), top: Math.round(box.top) }));
  });
  const boxes = await controls;
  expect(boxes.length).toBeGreaterThanOrEqual(4);
  expect(new Set(boxes.map((box) => box.height)).size).toBe(1);
  expect(new Set(boxes.map((box) => box.top))).toEqual(new Set([boxes[0].top]));
});

test('@layout the status strip stays one row at 1280', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab');
  const status = page.getByRole('list', { name: 'Node status' });
  const go = page.getByRole('button', { name: /Go to/ });
  await expect(status).toBeVisible();
  await expect(go).toBeVisible();
  const statusBox = await status.boundingBox();
  const goBox = await go.boundingBox();
  if (!statusBox || !goBox) throw new Error('Missing strip geometry');
  expect(Math.abs(statusBox.y + statusBox.height / 2 - (goBox.y + goBox.height / 2))).toBeLessThanOrEqual(2);
  await expect(go.evaluate((element) => element.getBoundingClientRect().right)).resolves.toBeLessThanOrEqual(1280 - 20);
  // The shortcut is one unit: Ctrl and K never split across two lines.
  const keys = go.locator('kbd');
  const ctrl = await keys.nth(0).boundingBox();
  const k = await keys.nth(1).boundingBox();
  if (!ctrl || !k) throw new Error('Missing shortcut geometry');
  expect(Math.abs(ctrl.y - k.y)).toBeLessThanOrEqual(1);
});

test('@layout theme segments stay equal and separated', async ({ page }) => {
  await installSyntheticApi(page);
  await page.goto('/more');
  const theme = page.locator('[aria-label="Theme"]').first();
  const boxes = [];
  for (const name of ['Dark', 'Light', 'System']) {
    const box = await theme.getByRole('radio', { name, exact: true }).boundingBox();
    if (!box) throw new Error(`Missing ${name} segment`);
    boxes.push(box);
  }
  const widths = boxes.map((box) => box.width);
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index].x - (boxes[index - 1].x + boxes[index - 1].width)).toBeGreaterThanOrEqual(2);
  }
});

test('@layout phone navigation distinguishes the active parent and clears the safe area', async ({ page }) => {
  test.skip(!isPhone(page), 'bottom navigation only');
  const inset = 34;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: inset } });
  await installSyntheticApi(page);
  await page.goto('/nodes/lnd-lab/invoices');
  const nav = page.getByRole('navigation', { name: 'Sections' });
  const wallet = nav.getByRole('link', { name: 'Wallet' });
  await expect(wallet).toHaveAttribute('aria-current', 'page');
  const channels = nav.getByRole('link', { name: 'Channels' });
  const fill = (link: typeof wallet) => link.evaluate(element => getComputedStyle(element).backgroundColor);
  const selected = await fill(wallet);
  expect(selected).not.toBe(await fill(channels));
  await channels.click();
  await page.mouse.move(0, 0);
  await expect(channels).toHaveAttribute('aria-current', 'page');
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  expect(await fill(channels)).toBe(selected);
  await expect(page.getByRole('link', { name: 'Open channel…', exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const enlarged of [false, true]) {
    if (enlarged) await doubleText(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const bar = await nav.evaluate(element => element.getBoundingClientRect().toJSON());
    expect(bar.bottom).toBe(page.viewportSize()!.height);
    for (const link of await nav.getByRole('link').all()) {
      const box = await link.evaluate(element => element.getBoundingClientRect().toJSON());
      expect(box.bottom).toBeLessThanOrEqual(bar.bottom - inset);
      expect(Math.min(box.height, box.width)).toBeGreaterThanOrEqual(44);
    }
    const body = page.getByTestId('page-body');
    expect(await body.evaluate(element => element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(bar.top);
  }
});

const longNodeName = 'Blitznetzwerk Frankfurt am Main – Rechenzentrum Nord';

for (const locale of ['en-US', 'de-DE']) test.describe(`phone chooser ${locale}`, () => {
  test.use({ locale });
  test('@layout the entire selected name and network fit beside the live controls', async ({ page }) => {
    test.skip(!isPhone(page), 'phone chooser only');
    await installSyntheticApi(page);
    const node = fixture('node_lnd');
    const label = locale === 'de-DE' ? longNodeName : node.label;
    await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: { ...node, label } }));
    await page.goto('/nodes/lnd-lab');
    await expect(page.getByRole('button', { name: '1 unresolved operation' })).toHaveText('1');
    await expect(page.getByRole('button', { name: 'Send and receive' })).toBeVisible();
    const chooser = page.getByRole('combobox', { name: 'Node' });
    const value = chooser.getByText(`${label} · Regtest`, { exact: true });
    await expect(value).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const enlarged of [false, true]) {
      if (enlarged) await doubleText(page);
      const fits = await value.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        return [element, element.closest('[role="combobox"]')!].every(container => {
          const box = container.getBoundingClientRect();
          return text.left >= box.left - 1 && text.right <= box.right + 1 &&
            text.top >= box.top - 1 && text.bottom <= box.bottom + 1;
        });
      });
      expect(fits, `${label} at ${enlarged ? '200%' : '100%'}`).toBe(true);
    }
  });
});

test.describe('phone overview composition', () => {
  test.use({ locale: 'de-DE' });
  test('@layout node context and utilities precede the complete quick-action group', async ({ page }) => {
    test.skip(!isPhone(page), 'phone overview only');
    await installSyntheticApi(page);
    const node = { ...fixture('node_lnd'), label: longNodeName, unresolved_operation_count: '1' };
    await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: node }));
    await page.goto('/nodes/lnd-lab');
    const balances = page.getByRole('heading', { name: 'Balances', exact: true });
    await expect(balances).toBeVisible();
    await expect(page.getByRole('heading', { name: node.label, exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const bounds = (element: Element) => {
      const { top, bottom, left, right } = element.getBoundingClientRect();
      return { top, bottom, left, right };
    };
    for (const enlarged of [false, true]) {
      if (enlarged) await doubleText(page);
      const live = await button('1 unresolved operation').evaluate(bounds);
      const money = await button('Send and receive').evaluate(bounds);
      expect(live.right).toBeLessThan(money.left);
      expect(live.bottom).toBeGreaterThan(money.top);
      const go = await button('Go to').evaluate(bounds);
      const status = await page.getByRole('main').getByText('Online', { exact: true }).first().evaluate(bounds);
      expect(status.right).toBeLessThan(go.left);
      const actions = await Promise.all(['Pay invoice', 'Receive', 'More actions'].map(name => button(name).evaluate(bounds)));
      expect(Math.min(...actions.map(action => action.top))).toBeGreaterThan(Math.max(go.bottom, status.bottom));
      if (!enlarged) {
        expect(Math.max(...actions.map(action => action.top))).toBeLessThan(Math.min(...actions.map(action => action.bottom)));
        expect((await balances.evaluate(bounds)).top).toBeLessThan(300);
      }
      await expectNoHorizontalOverflow(page);
    }
  });
});
