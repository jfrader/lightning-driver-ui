import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import examples from '../../contract/examples.v1.json' with { type: 'json' };
import { installSyntheticApi, operation } from './synthetic-api';
import { doubleText } from './text-size';

async function expectRenderedFont(page: Page, target: Locator, family: string) {
  await expect(target).toBeVisible();
  await target.evaluate(element => element.setAttribute('data-font-probe', ''));
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-font-probe]' });
  const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
  await target.evaluate(element => element.removeAttribute('data-font-probe'));
  await session.detach();
  expect(fonts.some(font => font.glyphCount > 0 && font.isCustomFont && (font.familyName === family || font.familyName.startsWith(`${family} `)))).toBe(true);
  return fonts;
}

for (const theme of ['dark', 'light']) test(`chosen faces paint headings, controls, machine values and portal surfaces in ${theme}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(theme => localStorage.setItem('lightning-driver.theme', theme), theme);
  await installSyntheticApi(page);
  // Hold application startup until the optional faces are available. Request-timing
  // tests below cover an unmodified cold startup where fallback is allowed.
  await page.route('**/assets/index-*.js', async route => {
    const response = await route.fetch();
    await page.waitForFunction(() => document.fonts.size > 0);
    await page.evaluate(async () => {
      await Promise.all([
        document.fonts.load('400 14px "Instrument Sans"'),
        document.fonts.load('500 14px "Instrument Sans"'),
        document.fonts.load('400 14px "Geist Mono"'),
        document.fonts.load('500 14px "Geist Mono"'),
      ]);
    });
    await route.fulfill({ response });
  });
  const hash = examples.fixtures.payments_page.value.items[0].payment_hash;
  await page.goto(`/nodes/lnd-lab/payments?selected=${hash}`);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => [...document.fonts].some(font => font.family.includes('Instrument Sans') && font.status === 'loaded'))).toBe(true);
  expect(await page.evaluate(() => [...document.fonts].every(font => font.display === 'optional'))).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expectRenderedFont(page, page.getByRole('heading', { name: 'Payments', exact: true }), 'Instrument Sans');
  await expectRenderedFont(page, page.getByRole('button', { name: 'Pay invoice', exact: true }), 'Instrument Sans');
  await expectRenderedFont(page, page.getByTitle(hash, { exact: true }), 'Geist Mono');
  const identifier = page.getByTitle(hash, { exact: true });
  await expect(identifier).toHaveCSS('font-variant-ligatures', 'none');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy payment hash', exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(hash);
  const numeric = page.locator('td[data-numeric]').first();
  if ((page.viewportSize()?.width ?? 0) >= 768) {
    await expect(numeric).toBeVisible();
    await expect(numeric).toHaveCSS('text-align', /right|end/);
    await expect(numeric).toHaveCSS('direction', 'ltr');
    await expect(numeric).toHaveCSS('font-variant-numeric', 'tabular-nums');
    await expectRenderedFont(page, numeric, 'Geist Mono');
    const rightGap = await numeric.evaluate(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return element.getBoundingClientRect().right - parseFloat(getComputedStyle(element).paddingRight) - range.getBoundingClientRect().right;
    });
    expect(Math.abs(rightGap)).toBeLessThanOrEqual(1);
    const widths = await numeric.evaluate(element => {
      const style = getComputedStyle(element.querySelector('span') ?? element);
      const canvas = document.createElement('canvas').getContext('2d')!;
      canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      return Array.from('0123456789', digit => canvas.measureText(digit).width);
    });
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(.01);
  }
  await page.goto('/nodes/lnd-lab/payments');
  await expect(page.getByRole('heading', { name: 'Payments', exact: true })).toBeVisible();
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog', { name: 'Go to' });
  await expectRenderedFont(page, palette.getByRole('option').first(), 'Instrument Sans');
  await page.keyboard.press('Escape');
  await page.goto(`/nodes/lnd-lab/operations/${operation('pay_invoice').id}`);
  await expectRenderedFont(page, page.getByRole('heading', { name: 'Review payment', exact: true }), 'Instrument Sans');
  await expect(page.getByText('Not sent', { exact: true })).toHaveAttribute('data-app-status', 'warning');
  await expectRenderedFont(page, page.getByTitle(operation('pay_invoice').review.destination ?? ''), 'Geist Mono');
  const heroFonts = await expectRenderedFont(page, page.getByText('2,500 sat', { exact: true }).first(), 'Geist Mono');
  expect(heroFonts.some(font => font.isCustomFont && font.postScriptName.includes('Medium'))).toBe(true);
  await doubleText(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.goto('/nodes/lnd-lab/channels');
  const unavailable = page.getByText('Balances not reported', { exact: true }).first();
  await expect(unavailable).toHaveCSS('font-style', 'normal');
  const fonts = await expectRenderedFont(page, unavailable, 'Instrument Sans');
  expect(fonts.some(font => font.postScriptName.includes('Italic'))).toBe(false);
});

type FontEvidence = { shifts: number[]; frames: { heading: number[]; action: number[] }[] };
declare global { interface Window { fontEvidence: FontEvidence } }

for (const locale of ['en-US', 'de-DE']) test.describe(locale, () => {
  test.use({ locale });
  for (const mode of ['cold', 'warm', 'delayed', 'failed']) {
    test(`${mode} font requests keep first-paint action geometry stable`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await installSyntheticApi(page);
      // Capture populated production markup and Emotion's actual CSSOM rules, with
      // fonts blocked. Replay it synchronously to isolate first-paint font loading
      // from route/data transitions (the status strip mounts asynchronously).
      const blockFonts = (route: Route) => route.abort();
      await page.route('**/*.woff2', blockFonts);
      await page.goto('/nodes/lnd-lab/payments');
      await expect(page.getByText(locale === 'de-DE' ? '2.500 sat' : '2,500 sat', { exact: true }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const html = await page.evaluate(() => {
        const styles = [...document.styleSheets].filter(sheet => sheet.ownerNode instanceof HTMLStyleElement)
          .flatMap(sheet => [...sheet.cssRules].map(rule => rule.cssText)).join('\n');
        return '<!doctype html>' + document.documentElement.outerHTML
          .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace('</head>', `<style>${styles}</style></head>`);
      });
      await page.unroute('**/*.woff2', blockFonts);
      const staticDocument = async (route: Route) => {
        await route.fulfill({ contentType: 'text/html', body: html });
        if (mode === 'cold' || mode === 'warm') {
          // Playwright routing disables HTTP caching. Remove interception for
          // these script-free, same-origin subresources, so warm really
          // exercises the browser cache rather than another mocked download.
          await page.unrouteAll();
          await page.context().unrouteAll();
        }
      };
      await page.route('**/typography-fixture', staticDocument);
      let release!: () => void;
      const pending = new Promise<void>(resolve => { release = resolve; });
      const requested: string[] = [];
      if (mode === 'delayed' || mode === 'failed') await page.route('**/*.woff2', async route => {
        requested.push(route.request().url());
        if (mode === 'failed') return route.abort();
        await pending;
        await route.continue();
      });
      await page.addInitScript(() => {
        window.fontEvidence = { shifts: [], frames: [] };
        let painted = false;
        new PerformanceObserver(list => {
          if (list.getEntries().some(entry => entry.name === 'first-contentful-paint')) painted = true;
        }).observe({ type: 'paint', buffered: true });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) if ('value' in entry && !('hadRecentInput' in entry && entry.hadRecentInput)) {
            window.fontEvidence.shifts.push(Number(entry.value));
          }
        }).observe({ type: 'layout-shift', buffered: true });
        const sample = () => {
          const heading = [...document.querySelectorAll('h2')].find(element => element.textContent === 'Payments');
          const action = [...document.querySelectorAll('button')].find(element => element.textContent === 'Pay invoice');
          // Layout can run before first paint, including optional's short block
          // period. Compare painted targets, not invisible pre-paint font metrics.
          // The layout-shift observer above still starts before any paint.
          if (heading && action && painted) {
            const box = (element: Element) => {
              const rect = element.getBoundingClientRect();
              return [rect.x, rect.y, rect.width, rect.height];
            };
            window.fontEvidence.frames.push({ heading: box(heading), action: box(action) });
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      await page.goto('/typography-fixture', { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('button', { name: 'Pay invoice', exact: true })).toBeVisible();
      if (mode === 'warm') {
        await page.evaluate(() => document.fonts.ready);
        await page.route('**/typography-fixture', staticDocument);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('button', { name: 'Pay invoice', exact: true })).toBeVisible();
      }
      if (mode === 'delayed') {
        await expect.poll(() => requested.length).toBeGreaterThan(0);
        await page.waitForTimeout(250); // Beyond optional's block period, before releasing actual bytes.
        release();
      }
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      const evidence = await page.evaluate(() => window.fontEvidence);
      await test.info().attach('font-loading', { body: JSON.stringify(evidence), contentType: 'application/json' });
      expect(evidence.frames.length).toBeGreaterThan(1);
      expect(evidence.shifts.reduce((sum, value) => sum + value, 0)).toBeLessThanOrEqual(.01);
      for (const role of ['heading', 'action'] as const) {
        for (let coordinate = 0; coordinate < 4; coordinate++) {
          const values = evidence.frames.map(frame => frame[role][coordinate]);
          expect(Math.max(...values) - Math.min(...values), `${role} coordinate ${coordinate}`).toBeLessThanOrEqual(1);
        }
      }
      if (mode === 'failed') expect(requested.length).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    });
  }
});
