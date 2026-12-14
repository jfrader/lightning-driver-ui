import { expect, test, type Locator } from '@playwright/test';
import { fixture, installSyntheticApi, operation } from './synthetic-api';
import { installNostrSigner } from './nostr-signer';
import { doubleText } from './text-size';
import { evaluateContrast, readContrastSamples } from './contrast';

const surfaces = ['bg', 'bg-soft', 'surface', 'surface-raised', 'surface-hover', 'surface-inset'];
const overlays = ['', 'accent-soft', 'accent-soft-hover', 'success-soft', 'warning-soft', 'info-soft', 'danger-soft', 'danger-soft-hover'];
const textRoles = ['text', 'text-muted', 'text-subtle', 'accent-text', 'success', 'warning', 'info', 'danger-text'];
const statusRoles = { success: 'success', warning: 'warning', info: 'info', danger: 'danger-text', unknown: 'text-muted' };

async function expectRole(target: Locator, role: string, property: 'color' | 'backgroundColor' = 'color') {
  await expect(target).toBeVisible();
  const colors = await target.evaluate((element, { role, property }) => {
    const style = getComputedStyle(element);
    const token = style.getPropertyValue(`--ui-color-${role}`).trim();
    if (!CSS.supports('color', token)) throw new Error(`Missing color role: ${role}`);
    const context = document.createElement('canvas').getContext('2d')!;
    context.fillStyle = token;
    const expected = context.fillStyle;
    context.fillStyle = style[property];
    return { actual: context.fillStyle, expected };
  }, { role, property });
  expect(colors.actual, `${role}/${property}`).toBe(colors.expected);
  if (property === 'color') {
    await target.evaluate((element, role) => element.setAttribute('data-contrast', `rendered/${role}`), role);
    const [sample] = await target.evaluateAll(readContrastSamples);
    const result = evaluateContrast(sample);
    expect(result.ratio, result.role).toBeGreaterThanOrEqual(result.minimum);
  }
}

async function expectStatus(container: Locator, tone: keyof typeof statusRoles, label: string) {
  const status = container.locator(`[data-app-status="${tone}"]`).filter({ hasText: label });
  await expect(status).toHaveText(tone === 'danger' ? `×${label}` : label);
  await expectRole(status, statusRoles[tone]);
  const marker = status.locator('[data-status-marker]');
  await expect(marker).toBeVisible();
  await expect(marker).toHaveAttribute('aria-hidden', 'true');
  await expect(marker).toHaveCSS('animation-name', 'none');
  const shape = await marker.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      width: parseFloat(style.width), height: parseFloat(style.height),
      radius: style.borderRadius, transform: style.transform,
      border: style.borderStyle, stroke: parseFloat(style.borderTopWidth),
      fill: style.backgroundColor, ink: style.color,
    };
  });
  expect(shape.width).toBeGreaterThan(0);
  if (tone === 'danger') {
    await expect(marker).toHaveText('×');
    expect(shape.height).toBeGreaterThan(0);
  } else if (tone === 'unknown') {
    expect(shape.width).toBeGreaterThan(shape.height);
    expect(shape.height).toBe(shape.stroke);
    await expect(marker).toHaveCSS('border-top-style', 'solid');
  } else {
    expect(shape.width).toBe(shape.height);
    expect(shape.border).toBe('solid');
    expect(shape.stroke).toBeGreaterThan(0);
    expect(shape.radius).toBe(tone === 'warning' ? '0px' : '50%');
    expect(shape.transform).toBe(tone === 'warning' ? 'matrix(0.707107, 0.707107, -0.707107, 0.707107, 0, 0)' : 'none');
    if (tone === 'success') expect(shape.fill).toBe(shape.ink);
    else {
      expect(shape.fill).toBe('rgba(0, 0, 0, 0)');
      expect(shape.stroke * 2).toBeLessThan(shape.width);
    }
  }
  return marker;
}

test('node status and freshness remain distinct from the peer connection', async ({ page }) => {
  await installSyntheticApi(page);
  const node = fixture('node_lnd');
  node.status.stale = true;
  await page.route('**/api/v1/nodes/lnd-lab', route => route.fulfill({ json: node }));
  await page.goto('/nodes/lnd-lab/peers');
  const rows = page.locator(':is(tr, li):has([data-row-primary])');
  await expectStatus(rows, 'success', 'Connected');
  await page.setViewportSize({ width: 1440, height: 1000 });
  const facts = page.getByRole('list', { name: 'Node status' });
  await expectStatus(facts, 'success', 'Online');
  await expectStatus(facts, 'warning', 'Stale');
  await page.route(url => url.pathname === '/api/v1/nodes', route => route.fulfill({ json: { ...fixture('nodes_page'), items: [node] } }));
  await page.goto('/fleet');
  await expectStatus(rows, 'success', 'Online');
  await expectStatus(rows, 'warning', 'Stale');
});

for (const theme of ['dark', 'light']) test(`primary actions use neutral fills, never amber, in ${theme}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(theme => localStorage.setItem('lightning-driver.theme', theme), theme);
  await installSyntheticApi(page);
  const payment = operation('pay_invoice');
  for (const [path, name, role = 'button'] of [
    ['', 'Pay invoice'],
    ['/payments', 'Pay invoice'],
    ['/invoices', 'Create invoice'],
    ['/onchain', 'Send on-chain'],
    ['/peers', 'Connect peer', 'link'],
    ['/onchain/send', 'Review send'],
    [`/payments/review/${payment.id}`, 'Pay with passkey'],
    [`/operations/${payment.id}`, 'Pay with passkey'],
  ] as const) {
    await page.goto(`/nodes/lnd-lab${path}`);
    const action = page.getByRole(role, { name, exact: true });
    await expectRole(action, 'text', 'backgroundColor');
    if (!path) {
      const trigger = page.getByRole('button', { name: 'Send and receive' });
      await expectRole(trigger, 'text', 'backgroundColor');
      await trigger.hover();
      await expectRole(trigger, 'text-muted', 'backgroundColor');
      await page.mouse.move(0, 0);
      await action.evaluate(element => element.parentElement!.setAttribute('inert', ''));
      await expectRole(page.getByRole('button', { name, exact: true, includeHidden: true }), 'surface-hover', 'backgroundColor');
    }
  }
  await page.route('**/api/v1/auth/bootstrap', route => route.fulfill({
    json: { ...fixture('bootstrap'), login_available: true, enrollment_available: true },
  }));
  await page.goto('/login');
  await expectRole(page.getByRole('button', { name: 'Continue with passkey' }), 'text', 'backgroundColor');
  await page.getByRole('button', { name: 'Enroll a sign-in method' }).click();
  await expectRole(page.getByRole('button', { name: 'Create passkey' }), 'text', 'backgroundColor');
  await installNostrSigner(page);
  await page.route('**/api/v1/auth/bootstrap', route => route.fulfill({
    json: { ...fixture('bootstrap'), login_available: true, passkey_login_available: false, nostr_login_available: true },
  }));
  await page.goto('/login');
  await expectRole(page.getByRole('button', { name: 'Sign in with Nostr' }), 'text', 'backgroundColor');
});

for (const locale of ['en-US', 'de-DE']) test.describe(locale, () => {
  test.use({ locale });
  for (const theme of ['dark', 'light']) test(`semantic roles remain readable and distinguishable in ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(theme => localStorage.setItem('lightning-driver.theme', theme), theme);
    await installSyntheticApi(page);
    const payments = fixture('payments_page');
    const [paid] = payments.items;
    payments.items.push(...['pending', 'failed', 'unknown'].map((state, index) => ({
      ...paid, state, payment_hash: String(index + 1).repeat(64),
    })));
    await page.route('**/api/v1/nodes/lnd-lab/payments?*', route => route.fulfill({ json: payments }));
    await page.goto(`/nodes/lnd-lab/payments?selected=${paid.payment_hash}`);
    const heading = page.getByRole('heading', { name: 'Payments', exact: true });
    await expect(heading).toBeVisible();
    const action = page.getByRole('button', { name: 'Pay invoice', exact: true });
    await expectRole(action, 'text', 'backgroundColor');
    await action.evaluate(element => element.setAttribute('data-contrast', 'rendered/primary-action'));
    const [label] = await action.evaluateAll(readContrastSamples);
    const [fill, ...surface] = label.backgrounds[0];
    const navigation = page.getByRole('navigation').getByRole('link').first();
    await expect(navigation).toBeVisible();
    await navigation.evaluate(element => element.setAttribute('data-contrast', 'rendered/navigation'));
    const [nav] = await navigation.evaluateAll(readContrastSamples);
    expect(evaluateContrast({ ...label, foreground: fill, backgrounds: [surface, ...nav.backgrounds] }).ratio).toBeGreaterThanOrEqual(3);
    expect(evaluateContrast(label).ratio).toBeGreaterThanOrEqual(4.5);
    const rows = page.locator(':is(tr, li):has([data-row-primary])');
    const selected = rows.filter({ has: page.locator('[aria-current="page"]') });
    await expectRole(selected, 'accent-soft', 'backgroundColor');
    await expect(selected).toHaveCSS('box-shadow', /[1-9]\d*px 0px 0px 0px inset/);
    await expect(rows.nth(1)).not.toHaveCSS('box-shadow', /inset/);
    const amount = selected.getByText(locale === 'de-DE' ? '2.500 sat' : '2,500 sat', { exact: true });
    await expectRole(amount, 'text');
    await expect(amount).toHaveCSS('font-family', /^"?Geist Mono/);
    await expect(amount).toHaveCSS('font-variant-numeric', 'tabular-nums');
    await expectStatus(selected, 'success', 'Succeeded');
    await expect(page.locator('[data-app-status="success"]').filter({ hasText: 'Succeeded' })).toHaveCount(2);
    const warningMarker = await expectStatus(rows, 'warning', 'Pending');
    await expectStatus(rows, 'danger', 'Failed');
    await expectStatus(rows, 'unknown', 'Outcome unknown');
    const markerSize = await warningMarker.evaluate(element => [element.clientWidth, element.clientHeight]);
    await warningMarker.evaluate(element => element.removeAttribute('aria-hidden'));
    expect(await warningMarker.evaluate(element => [element.clientWidth, element.clientHeight])).toEqual(markerSize);
    await warningMarker.evaluate(element => element.setAttribute('aria-hidden', 'true'));
    const link = selected.locator('[data-row-primary]');
    await expect(link).not.toHaveCSS('background-color', await action.evaluate(element => getComputedStyle(element).backgroundColor));
    await link.focus();
    await expect(link).toHaveCSS('outline', /solid 2px/);
    await expect(link).toHaveCSS('outline-offset', '2px');
    await action.focus();
    await expect(action).toHaveCSS('outline-width', '2px');
    await expect(action).toHaveCSS('outline-offset', '2px');
    await expect(action).toHaveCSS('outline-style', 'solid');
    // Exercise the existing painted theme seam, not a second CSS-variable implementation.
    await heading.evaluate((element, { surfaces, overlays, textRoles }) => {
      // Keep the probes under the theme owner, outside responsive shell branches.
      let root = element;
      while (root.parentElement && root.parentElement.id !== 'root') root = root.parentElement;
      const fixture = document.createElement('section');
      fixture.id = 'semantic-probes';
      fixture.setAttribute('aria-label', 'Semantic roles');
      for (const surface of surfaces) {
        const base = document.createElement('div');
        base.style.background = `var(--ui-color-${surface})`;
        base.style.padding = '8px';
        for (const overlay of overlays) {
          const layer = document.createElement('div');
          if (overlay) layer.style.background = `var(--ui-color-${overlay})`;
          for (const role of textRoles) {
            const text = document.createElement('span');
            text.dataset.contrast = `${surface}/${overlay || 'plain'}/${role}`;
            text.style.color = `var(--ui-color-${role})`;
            text.textContent = `${role} `;
            layer.append(text);
          }
          const control = document.createElement('button');
          control.className = 'app-focus';
          control.textContent = surface;
          control.style.cssText = 'color:var(--ui-color-text);background:var(--ui-color-surface);border:1px solid var(--ui-color-border-control);padding:12px';
          control.dataset.control = overlay ? `${surface}/${overlay}` : surface;
          layer.append(control);
          base.append(layer);
        }
        fixture.append(base);
      }
      root.prepend(fixture);
    }, { surfaces, overlays, textRoles });

    async function resizePayments(width: number) {
      await page.setViewportSize({ width, height: 1000 });
      await expect(page.locator(width === 390 ? 'li [data-row-primary]' : 'tr [data-row-primary]').first()).toBeVisible();
    }

    const headingRole = 'painted-heading/text';
    for (const [width, enlarged] of [[390, false], [1440, false], [390, true], [1440, true]] as const) {
      await resizePayments(width);
      if (width === 390 && enlarged) await doubleText(page);
      await expect(heading).toBeVisible();
      await heading.evaluate((element, role) => element.setAttribute('data-contrast', role), headingRole);
      await expect(page.locator('#semantic-probes [data-contrast]')).toHaveCount(surfaces.length * overlays.length * textRoles.length);
      const samples = await page.locator('[data-contrast], [data-control]').evaluateAll(readContrastSamples);
      expect(samples.filter(sample => sample.role === headingRole), `${theme}/${width}/${headingRole}`).toHaveLength(1);
      const results = samples.map(evaluateContrast);
      await test.info().attach(`contrast-${width}-${enlarged ? '200' : '100'}`, { body: JSON.stringify(results), contentType: 'application/json' });
      for (const result of results) expect(result.ratio, `${theme}/${width}/${result.role}`).toBeGreaterThanOrEqual(result.minimum);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    }

    const focus = page.locator('[data-control="surface"]');
    await focus.focus();
    await expect(focus).toHaveCSS('outline-style', 'solid');
    await expect(focus).toHaveCSS('outline-width', '2px');
    await expect(focus).toHaveCSS('outline-offset', '2px');
    await expect(focus).toHaveCSS('transition-duration', '0s');
    await page.emulateMedia({ forcedColors: 'active' });
    for (const width of [390, 1440]) {
      await resizePayments(width);
      await expect(selected).toHaveCSS('outline-style', 'solid');
      await focus.focus();
      await expect(focus).toHaveCSS('outline-style', 'solid');
      await expect(focus).toHaveCSS('forced-color-adjust', 'auto');
      for (const tone of ['success', 'warning', 'danger', 'unknown']) {
        const marker = rows.locator(`[data-app-status="${tone}"] [data-status-marker]`);
        await expect(marker).toHaveCSS('forced-color-adjust', 'auto');
        if (tone === 'success') {
          const paint = await marker.evaluate(element => {
            const style = getComputedStyle(element);
            return { border: style.borderTopColor, text: style.color, width: parseFloat(style.borderTopWidth) };
          });
          expect(paint.width).toBeGreaterThan(0);
          expect(paint.border).toBe(paint.text);
        }
      }
    }
    await page.emulateMedia({ forcedColors: 'none' });
    await page.goto('/nodes/lnd-lab/channels');
    const info = await expectStatus(rows, 'info', 'Opening');
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(info).toHaveCSS('forced-color-adjust', 'auto');
  });
});
