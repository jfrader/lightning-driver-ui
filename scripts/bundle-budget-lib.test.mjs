import { describe, expect, it } from 'vitest';
import {
  chartChunk,
  evaluateBudget as evaluateBuild,
  initialChunks,
  initialRouteLimit,
  isChartModule,
  withoutChunkHashes,
} from './bundle-budget-lib.mjs';

const ROOT = '/repo';
const chunk = (fileName, overrides = {}) => ({
  fileName,
  isEntry: false,
  imports: [],
  facadeModuleId: null,
  moduleIds: [`${ROOT}/src/${fileName}.tsx`],
  gzipBytes: 0,
  ...overrides,
});

/** Entry with one statically imported vendor chunk, a lazy screen and the lazy chart chunk. */
function build({ entryBytes = 200_000, vendorBytes = 50_000, chartBytes = 80_000, chartInEntry = false } = {}) {
  return [
    chunk('index', {
      isEntry: true,
      imports: ['vendor'],
      gzipBytes: entryBytes,
      moduleIds: [`${ROOT}/src/main.tsx`, ...(chartInEntry ? [`${ROOT}/node_modules/recharts/es6/index.js`] : [])],
    }),
    chunk('vendor', { gzipBytes: vendorBytes, moduleIds: [`${ROOT}/node_modules/react-dom/index.js`] }),
    chunk('PaymentsPage', { imports: ['vendor'], gzipBytes: 1_000, facadeModuleId: `${ROOT}/src/features/payments/PaymentsPage.tsx` }),
    ...(chartInEntry
      ? []
      : [
          chunk('ShareBarChart', {
            gzipBytes: chartBytes,
            facadeModuleId: `${ROOT}/src/charts/ShareBarChart.tsx`,
            moduleIds: [`${ROOT}/src/charts/ShareBarChart.tsx`, `${ROOT}/node_modules/recharts/es6/index.js`],
          }),
        ]),
  ];
}

const BUDGET = {
  initialRouteGzipBytes: 250_000, chartChunkGzipBytes: 80_000,
  fonts: { totalBytes: 80_000, fileBytes: 30_000, preloadCount: 1, preloadBytes: 30_000 },
  cssGzipBytes: 6_000, widgetsGzipBytes: 20_000, motionGzipBytes: 47_642,
  dependencyOffset: { initialGzipBytes: 250_000, initialDependencies: ['react-dom'] },
};
const ASSETS = [
  { fileName: 'index.html', source: '<html></html>', bytes: 13, gzipBytes: 30 },
  { fileName: 'assets/index.css', source: '', bytes: 0, gzipBytes: 0 },
];
const evaluateBudget = (chunks, budget = BUDGET, assets = ASSETS, dependencies = []) => evaluateBuild(chunks, budget, assets, dependencies);

describe('initial route', () => {
  it('is the entry and its static imports, not lazy screens or the chart', () => {
    expect(initialChunks(build()).map((c) => c.fileName)).toEqual(['index', 'vendor']);
  });

  it('follows transitive static imports once, including shared dependencies and cycles', () => {
    const chunks = build();
    chunks[1].imports = ['runtime'];
    chunks[0].imports.push('runtime');
    chunks.push(chunk('runtime', { imports: ['vendor'], gzipBytes: 2_000 }));
    const result = evaluateBudget(chunks, { ...BUDGET, initialRouteGzipBytes: 252_000 });
    expect(result.initial.map((c) => c.fileName)).toEqual(['index', 'vendor', 'runtime']);
    expect(result.initialGzipBytes).toBe(252_000);
    expect(result.failures).toEqual([]);
  });

  it('refuses a build without exactly one entry', () => {
    expect(() => initialChunks([chunk('a'), chunk('b')])).toThrow('Expected one entry chunk, found 0');
  });

  it('recognises the chart module and its library only', () => {
    expect(isChartModule(`${ROOT}/src/charts/ShareBarChart.tsx`)).toBe(true);
    expect(isChartModule(`${ROOT}/node_modules/recharts/es6/index.js`)).toBe(true);
    expect(isChartModule(`${ROOT}/src/components/ShareBar.tsx`)).toBe(false);
    expect(chartChunk(build())?.fileName).toBe('ShareBarChart');
  });
});

describe('measurement', () => {
  it('drops sibling chunk hashes so a rehash elsewhere does not move a size', () => {
    const names = ['assets/index-AbC123xY.js', 'assets/ShareBar-Zz_9-0aa.js'];
    const first = 'import{a}from"./index-AbC123xY.js";import("./ShareBar-Zz_9-0aa.js")';
    const rehashed = 'import{a}from"./index-QqQqQqQq.js";import("./ShareBar-Zz_9-0aa.js")';
    expect(withoutChunkHashes(first, names)).toBe('import{a}from"./index.js";import("./ShareBar.js")');
    expect(withoutChunkHashes(rehashed, ['assets/index-QqQqQqQq.js', names[1]])).toBe(withoutChunkHashes(first, names));
  });
});

describe('budget gate', () => {
  it('passes at exactly the budget', () => {
    const result = evaluateBudget(build(), BUDGET);
    expect(result.initialGzipBytes).toBe(250_000);
    expect(result.failures).toEqual([]);
  });

  it.each([1, 1_250])('passes %i bytes over the recorded initial route', (growth) => {
    expect(evaluateBudget(build({ vendorBytes: 50_000 + growth }), BUDGET).failures).toEqual([]);
  });

  it('fails one byte past the tolerance, naming the overrun and exact measurement', () => {
    const result = evaluateBudget(build({ vendorBytes: 51_251 }), BUDGET);
    expect(result.failures).toEqual(['Initial route is 251251 B gzip, over the tolerated limit of 251250 B by 1 B (recorded 250000 B).']);
  });

  it('rejects deliberate 1% initial-route growth', () => {
    expect(evaluateBudget(build({ entryBytes: 202_500 }), BUDGET).failures).toHaveLength(1);
  });

  it('uses a 1 kB floor for smaller budgets and never rounds the tolerance up', () => {
    const budget = { ...BUDGET, initialRouteGzipBytes: 100_000 };
    expect(initialRouteLimit(budget.initialRouteGzipBytes)).toBe(101_000);
    expect(evaluateBudget(build({ entryBytes: 50_000, vendorBytes: 51_000 }), budget).failures).toEqual([]);
    expect(evaluateBudget(build({ entryBytes: 50_000, vendorBytes: 51_001 }), budget).failures).toHaveLength(1);
    expect(initialRouteLimit(250_001)).toBe(251_251);
  });

  it('fails when the entry imports the chart module, even within the byte budget', () => {
    const result = evaluateBudget(build({ entryBytes: 100_000, chartInEntry: true }), BUDGET);
    expect(result.failures).toEqual([
      `The initial route imports the chart module through index: ${ROOT}/node_modules/recharts/es6/index.js.`,
      'No separate chart chunk: the chart module must load lazily, on first chart render.',
    ]);
  });

  it('fails when the chart chunk grows past its own budget', () => {
    const result = evaluateBudget(build({ chartBytes: 80_500 }), BUDGET);
    expect(result.failures).toEqual(['Chart chunk is 80500 B gzip, over the budget of 80000 B by 500 B.']);
  });

  it('detects eager chart library imports even when a lazy chart facade still exists', () => {
    const chunks = build();
    chunks[1].moduleIds.push('/repo/node_modules/recharts/es6/cartesian/Bar.js');
    expect(evaluateBudget(chunks).failures.join()).toContain('initial route imports the chart module through vendor');
  });

  it('counts chart secondary chunks and shared imports once, excluding initial chunks', () => {
    const chunks = build({ chartBytes: 79_000 });
    chunks.at(-1).imports = ['library', 'vendor'];
    chunks.push(chunk('library', { gzipBytes: 1_000, imports: ['vendor'] }));
    expect(evaluateBudget(chunks).failures).toEqual([]);
    chunks.at(-1).gzipBytes++;
    expect(evaluateBudget(chunks).failures.join()).toContain('Chart closure is 80001 B');
  });

  it('charges a standalone SVG sparkline to widgets, not the existing chart allowance', () => {
    const chunks = build();
    chunks.unshift(chunk('Sparkline', {
      facadeModuleId: '/repo/src/charts/Sparkline.tsx',
      moduleIds: ['/repo/src/charts/Sparkline.tsx'],
      gzipBytes: 20_001,
    }));
    expect(evaluateBudget(chunks).chart.fileName).toBe('ShareBarChart');
    expect(evaluateBudget(chunks).failures.join()).toContain('Widgets is 20001 B');
  });
});

describe('asset and aggregate allowances', () => {
  it('sums unique font assets at the full allowance, not a per-face allowance', () => {
    const fonts = [
      { fileName: 'a.woff2', bytes: 30_000 },
      { fileName: 'b.woff2', bytes: 30_000 },
      { fileName: 'c.woff2', bytes: 20_000 },
    ];
    expect(evaluateBudget(build(), BUDGET, [...ASSETS, ...fonts, fonts[0]]).fontBytes).toBe(80_000);
    expect(evaluateBudget(build(), BUDGET, [...ASSETS, ...fonts]).failures).toEqual([]);
    fonts[2].bytes++;
    expect(evaluateBudget(build(), BUDGET, [...ASSETS, ...fonts]).failures.join()).toContain('Font total is 80001 B');
  });

  it('rejects missing font URLs referenced by emitted CSS', () => {
    const assets = [ASSETS[0], { ...ASSETS[1], source: '@font-face{src:url("./missing.woff2")}' }];
    expect(() => evaluateBudget(build(), BUDGET, assets)).toThrow('Missing font asset assets/missing.woff2');
  });

  it('aggregates CSS files once, including secondary stylesheets', () => {
    const sheet = { fileName: 'widget.css', source: '', gzipBytes: 3_000 };
    const assets = [ASSETS[0], { ...ASSETS[1], gzipBytes: 3_000 }, sheet, sheet];
    expect(evaluateBudget(build(), BUDGET, assets).failures).toEqual([]);
    sheet.gzipBytes++;
    expect(evaluateBudget(build(), BUDGET, assets).failures.join()).toContain('CSS is 6001 B');
  });

  it('rejects invalid measurements rather than letting NaN bypass a cap', () => {
    expect(() => evaluateBudget(build(), BUDGET, [...ASSETS, { fileName: 'font.woff2' }])).toThrow('Invalid measurement');
  });
  it.each([
    ['Font total', { fonts: { ...BUDGET.fonts, totalBytes: 30_000 } }, [{ fileName: 'font.woff2', bytes: 30_000 }]],
    ['Font file font.woff2', {}, [{ fileName: 'font.woff2', bytes: 30_000 }]],
    ['CSS', {}, [{ fileName: 'extra.css', source: '', gzipBytes: 6_000 }]],
  ])('passes the exact %s cap and rejects one byte over', (name, config, extra) => {
    const assets = [...ASSETS, ...extra];
    expect(evaluateBudget(build(), { ...BUDGET, ...config }, assets).failures).toEqual([]);
    const last = assets.at(-1);
    if (last.bytes !== undefined) last.bytes++; else last.gzipBytes++;
    expect(evaluateBudget(build(), { ...BUDGET, ...config }, assets).failures.join()).toContain(`${name} is `);
  });

  it.each([
    ['Widgets', '/repo/src/features/overview/RecentPayments.tsx', 20_000],
    ['Motion', '/repo/node_modules/motion-dom/index.js', 47_642],
  ])('caps %s across split chunks and counts shared static dependencies once', (name, moduleId, limit) => {
    const chunks = build();
    chunks.push(chunk('a', { moduleIds: [moduleId], imports: ['shared', 'vendor'], gzipBytes: 1_000 }));
    chunks.push(chunk('b', { moduleIds: [moduleId], imports: ['shared'], gzipBytes: 1_000 }));
    chunks.push(chunk('shared', { gzipBytes: limit - 2_000, ...(name === 'Motion' ? { moduleIds: ['/repo/node_modules/motion-utils/index.js'] } : {}) }));
    expect(evaluateBudget(chunks).failures).toEqual([]);
    chunks.at(-1).gzipBytes++;
    expect(evaluateBudget(chunks).failures.join()).toContain(`${name} is ${limit + 1} B`);
  });

  it('checks font preloads by emitted URL, count and size', () => {
    const assets = [{ ...ASSETS[1], source: '@font-face{font-family:Test;src:url("../font.woff2")}' }, { fileName: 'index.html', source: '<link rel="preload" as="font" href="/font.woff2" crossorigin type="font/woff2">' }, { fileName: 'font.woff2', bytes: 30_000 }];
    expect(evaluateBudget(build(), BUDGET, assets).failures).toEqual([]);
    assets.at(-1).bytes++;
    expect(evaluateBudget(build(), BUDGET, assets).failures.join()).toContain('Font preload font.woff2 is 30001 B');
    assets[1].source += assets[1].source;
    expect(evaluateBudget(build(), BUDGET, assets).failures.join()).toContain('Font preload count is 2');
    assets.pop();
    expect(() => evaluateBudget(build(), BUDGET, assets)).toThrow('Missing font asset');
  });

  it('rejects a preload for an emitted font absent from font-face declarations', () => {
    const assets = [
      { ...ASSETS[0], source: '<link rel="preload" as="font" href="/unused.woff2">' },
      { ...ASSETS[1], source: '@font-face{font-family:Test;src:url("../used.woff2")} .icon{background:url("../unused.woff2")}' },
      { fileName: 'used.woff2', bytes: 100 }, { fileName: 'unused.woff2', bytes: 100 },
    ];
    expect(evaluateBudget(build(), BUDGET, assets).failures.join()).toContain('Font preload unused.woff2 has no matching @font-face URL');
    assets[0].source = '<link rel="preload" as="font" href="/used.woff2" crossorigin type="font/woff2">';
    expect(evaluateBudget(build(), BUDGET, assets).failures).toEqual([]);
  });

  it('resolves nested font-face URLs and requires the same query string on the preload', () => {
    const assets = [
      { ...ASSETS[0], source: '<link rel="preload" as="font" href="/font.woff2?v=1" crossorigin type="font/woff2">' },
      { ...ASSETS[1], source: '@media screen{@font-face{font-family:Test;src:url("../font.woff2?v=1")}}' },
      { fileName: 'font.woff2', bytes: 100 },
    ];
    expect(evaluateBudget(build(), BUDGET, assets).failures).toEqual([]);
    assets[0].source = '<link rel="preload" as="font" href="/font.woff2?v=2">';
    expect(evaluateBudget(build(), BUDGET, assets).failures.join()).toContain('has no matching @font-face URL');
  });

  it('fails loudly for missing expected outputs and invalid config', () => {
    expect(() => evaluateBudget(build(), BUDGET, [])).toThrow('Missing emitted HTML');
    expect(() => evaluateBudget(build(), BUDGET, ASSETS.slice(0, 1))).toThrow('Missing emitted CSS');
    const chunks = build();
    chunks[0].imports.push('missing.js');
    expect(() => evaluateBudget(chunks)).toThrow('Missing static import missing.js');
    for (const invalid of [undefined, -1, Infinity, '6000']) {
      expect(() => evaluateBudget(build(), { ...BUDGET, cssGzipBytes: invalid })).toThrow('Invalid budget');
    }
  });

  it.each([
    'type="font/woff2"',
    'crossorigin',
    'crossorigin="use-credentials" type="font/woff2"',
  ])('rejects font preload request attributes that do not match CSS font requests: %s', (attributes) => {
    const assets = [
      { ...ASSETS[0], source: `<link rel="preload" as="font" href="/font.woff2" ${attributes}>` },
      { ...ASSETS[1], source: '@font-face{font-family:Test;src:url("../font.woff2")}' },
      { fileName: 'font.woff2', bytes: 100 },
    ];
    expect(evaluateBudget(build(), BUDGET, assets).failures.join()).toContain('font/woff2 and anonymous CORS');
  });

  it.each(['/repo/node_modules/@new/runtime/index.js', '/repo/node_modules/parent/node_modules/@new/runtime/index.js'])('requires an offset for a direct runtime package resolved at %s', (id) => {
    const chunks = build({ entryBytes: 200_001 });
    chunks[0].moduleIds.push(id);
    expect(evaluateBudget(chunks, BUDGET, ASSETS, ['@new/runtime']).failures.join()).toContain('Dependency offset');
    chunks[0].gzipBytes--;
    expect(evaluateBudget(chunks, BUDGET, ASSETS, ['@new/runtime']).failures).toEqual([]);
  });

  it('does not flag an already-baselined nested runtime dependency on unrelated tolerated growth', () => {
    const chunks = build({ entryBytes: 200_001 });
    chunks[0].moduleIds.push('/repo/node_modules/hoist-non-react-statics/node_modules/react-is/index.js');
    const budget = { ...BUDGET, dependencyOffset: { ...BUDGET.dependencyOffset, initialDependencies: ['react-dom', 'react-is'] } };
    expect(evaluateBudget(chunks, budget, ASSETS, ['react-is']).failures).toEqual([]);
  });
});
