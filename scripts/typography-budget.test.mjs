import { describe, expect, it } from 'vitest';
import { evaluateTypographyAssets } from './bundle-budget-lib.mjs';

const font = (name, bytes) => ({ fileName: `assets/${name}.woff2`, bytes, gzipBytes: bytes });
const css = bytes => ({ fileName: 'assets/app.css', bytes, gzipBytes: bytes });
const preload = '<link rel="preload" href="/assets/sans.woff2" as="font" type="font/woff2" crossorigin>';

describe('production typography budgets', () => {
  it('accepts exact total, per-file and CSS caps and counts each emitted URL once', () => {
    const assets = [font('sans', 30_000), font('mono', 30_000), font('italic', 20_000), css(6_000)];
    expect(evaluateTypographyAssets([...assets, assets[0]], preload)).toMatchObject({ fontBytes: 80_000, cssGzipBytes: 6_000, failures: [] });
  });
  it.each([
    [[font('sans', 30_001), css(6_000)], preload, /per-file/],
    [[font('sans', 30_000), font('mono', 30_000), font('italic', 20_001), css(6_000)], preload, /total/],
    [[font('sans', 30_000), css(6_001)], preload, /CSS/],
    [[font('sans', 30_000), css(6_000)], preload + preload, /one font preload/],
    [[font('sans', 30_000), css(6_000)], preload.replace('sans.woff2', 'missing.woff2'), /emitted/],
    [[font('sans', 30_000), css(6_000)], preload.replace(' crossorigin', ''), /attributes/],
    [[font('sans', 30_000), css(6_000)], preload.replace('crossorigin', 'crossorigin="use-credentials"'), /attributes/],
    [[css(6_000)], '', /No WOFF2/],
    [[font('sans', 30_000)], preload, /No CSS/],
  ])('rejects an exceeded cap or incomplete delivery', (assets, html, message) => {
    expect(evaluateTypographyAssets(assets, html).failures.join('\n')).toMatch(message);
  });
});
