// Pure budget logic for scripts/bundle-budget.mjs, kept free of the build so it can be unit-tested.

/** Module ids that belong to the chart module and its library; none may load with the initial route. */
const CHART_MODULE = /[\\/](src[\\/]charts[\\/]|node_modules[\\/]recharts[\\/])/;
const INITIAL_ROUTE_TOLERANCE = 0.005;
const INITIAL_ROUTE_TOLERANCE_FLOOR_BYTES = 1_000;

export function initialRouteLimit(recordedBytes) {
  return Math.floor(recordedBytes + Math.max(recordedBytes * INITIAL_ROUTE_TOLERANCE, INITIAL_ROUTE_TOLERANCE_FLOOR_BYTES));
}

/**
 * Chunk code with the content hashes of sibling chunk file names removed (`index-AbC123xY.js` →
 * `index.js`). Chunks import each other by hashed name; without this, an unrelated change that
 * rehashes one chunk moves the gzip size of every chunk importing it by a byte or two.
 *
 * @param {string} code
 * @param {string[]} fileNames emitted chunk file names, e.g. `assets/index-AbC123xY.js`
 */
export function withoutChunkHashes(code, fileNames) {
  let normalised = code;
  for (const fileName of fileNames) {
    const base = fileName.split('/').pop();
    const stable = base.replace(/-[\w-]+(\.js)$/, '$1');
    if (stable !== base) normalised = normalised.replaceAll(base, stable);
  }
  return normalised;
}

export function isChartModule(id) {
  return CHART_MODULE.test(id);
}

/**
 * The chunks the browser loads before the first screen renders: the entry and, transitively, every
 * chunk it imports statically (Vite emits a modulepreload link for each of them).
 *
 * @param {{ fileName: string, isEntry: boolean, imports: string[] }[]} chunks
 */
export function initialChunks(chunks) {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const entries = chunks.filter((chunk) => chunk.isEntry);
  if (entries.length !== 1) throw new Error(`Expected one entry chunk, found ${entries.length}`);
  const seen = new Set();
  const visit = (chunk) => {
    if (seen.has(chunk.fileName)) return;
    seen.add(chunk.fileName);
    for (const name of chunk.imports) {
      const imported = byName.get(name);
      if (imported) visit(imported);
    }
  };
  visit(entries[0]);
  return chunks.filter((chunk) => seen.has(chunk.fileName));
}

/** The lazily loaded chunk whose facade is the chart module, or `null` when it was not split out. */
export function chartChunk(chunks) {
  return chunks.find((chunk) => chunk.facadeModuleId !== null && isChartModule(chunk.facadeModuleId)) ?? null;
}

/**
 * Compares a measured build with the committed budget.
 *
 * @param {{ fileName: string, isEntry: boolean, imports: string[], facadeModuleId: string | null,
 *   moduleIds: string[], gzipBytes: number }[]} chunks
 * @param {{ initialRouteGzipBytes: number, chartChunkGzipBytes: number }} budget
 */
export function evaluateBudget(chunks, budget) {
  const initial = initialChunks(chunks);
  const initialGzipBytes = initial.reduce((sum, chunk) => sum + chunk.gzipBytes, 0);
  const chart = chartChunk(chunks);
  const failures = [];

  const initialLimit = initialRouteLimit(budget.initialRouteGzipBytes);
  if (initialGzipBytes > initialLimit) {
    failures.push(
      `Initial route is ${initialGzipBytes} B gzip, over the tolerated limit of ${initialLimit} B by ${initialGzipBytes - initialLimit} B (recorded ${budget.initialRouteGzipBytes} B).`,
    );
  }
  for (const chunk of initial) {
    const charts = chunk.moduleIds.filter(isChartModule);
    if (charts.length > 0) {
      failures.push(`The initial route imports the chart module through ${chunk.fileName}: ${charts.slice(0, 3).join(', ')}.`);
    }
  }
  if (chart === null) {
    failures.push('No separate chart chunk: the chart module must load lazily, on first chart render.');
  } else if (chart.gzipBytes > budget.chartChunkGzipBytes) {
    failures.push(
      `Chart chunk is ${chart.gzipBytes} B gzip, over the budget of ${budget.chartChunkGzipBytes} B by ${chart.gzipBytes - budget.chartChunkGzipBytes} B.`,
    );
  }

  return { initial, initialGzipBytes, chart, failures };
}

/** The measured values as a budget file body: the measurement itself, no headroom. */
export function budgetFromMeasurement(result) {
  return { initialRouteGzipBytes: result.initialGzipBytes, chartChunkGzipBytes: result.chart?.gzipBytes ?? 0 };
}

const FONT_TOTAL_BYTES = 80_000;
const FONT_FILE_BYTES = 30_000;
const CSS_GZIP_BYTES = 6_000;

/** App-local delivery caps; emitted asset URLs are counted once, independently of chunk imports. */
export function evaluateTypographyAssets(assets, html) {
  const unique = [...new Map(assets.map(asset => [asset.fileName, asset])).values()];
  const fonts = unique.filter(asset => asset.fileName.endsWith('.woff2'));
  const css = unique.filter(asset => asset.fileName.endsWith('.css'));
  const fontBytes = fonts.reduce((sum, asset) => sum + asset.bytes, 0);
  const cssGzipBytes = css.reduce((sum, asset) => sum + asset.gzipBytes, 0);
  const failures = [];
  if (!fonts.length) failures.push('No WOFF2 assets emitted.');
  if (!css.length) failures.push('No CSS assets emitted.');
  if (fontBytes > FONT_TOTAL_BYTES) failures.push(`Font total ${fontBytes} B exceeds ${FONT_TOTAL_BYTES} B.`);
  for (const font of fonts) {
    if (font.bytes > FONT_FILE_BYTES) failures.push(`Font ${font.fileName} is ${font.bytes} B, above the per-file cap ${FONT_FILE_BYTES} B.`);
  }
  if (cssGzipBytes > CSS_GZIP_BYTES) failures.push(`CSS ${cssGzipBytes} B gzip exceeds ${CSS_GZIP_BYTES} B.`);
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => match[0]);
  const preloads = links.filter(link => /\brel=["']preload["']/i.test(link) && /\bas=["']font["']/i.test(link));
  if (preloads.length !== 1) failures.push(`Expected one font preload, found ${preloads.length}.`);
  for (const link of preloads) {
    const href = /\bhref=["']([^"']+)["']/i.exec(link)?.[1];
    const font = fonts.find(asset => `/${asset.fileName}` === href);
    if (!font) failures.push(`Font preload ${href} does not reference an emitted WOFF2 asset.`);
    const cors = /\bcrossorigin(?:\s*=\s*["']([^"']*)["'])?(?=\s|\/?>)/i.exec(link);
    if (!/\btype=["']font\/woff2["']/i.test(link) || !cors || !['', 'anonymous'].includes(cors[1] ?? '')) {
      failures.push('Font preload attributes must match font/woff2 and anonymous CORS.');
    }
  }
  return { fonts, fontBytes, cssGzipBytes, failures };
}
