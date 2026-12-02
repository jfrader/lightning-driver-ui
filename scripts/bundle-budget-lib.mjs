// Pure budget logic for scripts/bundle-budget.mjs, kept free of the build so it can be unit-tested.
import { JSDOM } from 'jsdom';
import { parse } from 'postcss';

/** Module ids that belong to the chart module and its library; none may load with the initial route. */
const CHART_MODULE = /[\\/](src[\\/]charts[\\/]ShareBarChart\.[cm]?[jt]sx?$|node_modules[\\/]recharts[\\/])/;
const INITIAL_ROUTE_TOLERANCE = 0.005;
const INITIAL_ROUTE_TOLERANCE_FLOOR_BYTES = 1_000;
const ASSET_ORIGIN = 'https://budget.invalid';

function sumBytes(items, field = 'gzipBytes') {
  return items.reduce((total, item) => {
    if (!Number.isSafeInteger(item[field]) || item[field] < 0) throw new Error(`Invalid measurement ${item.fileName}.${field}: ${item[field]}`);
    return total + item[field];
  }, 0);
}

function modulePackageName(id) {
  const packagePath = id.replaceAll('\\', '/').split('/node_modules/').slice(1).at(-1);
  return packagePath?.match(/^(@[^/]+\/[^/]+|[^/]+)/)?.[1];
}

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
  const entries = chunks.filter((chunk) => chunk.isEntry);
  if (entries.length !== 1) throw new Error(`Expected one entry chunk, found ${entries.length}`);
  return staticClosure(chunks, entries);
}

function staticClosure(chunks, roots) {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const seen = new Set();
  const visit = (chunk) => {
    if (seen.has(chunk.fileName)) return;
    seen.add(chunk.fileName);
    for (const name of chunk.imports) {
      const imported = byName.get(name);
      if (!imported) throw new Error(`Missing static import ${name} from ${chunk.fileName}`);
      visit(imported);
    }
  };
  roots.forEach(visit);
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
 * Assets contain emitted fileName/source, raw bytes and level-9 gzipBytes. Runtime dependencies
 * are the package.json dependency names, not transitive packages or development tools.
 */
export function evaluateBudget(chunks, budget, assets, runtimeDependencies) {
  validateBudget(budget);
  const initial = initialChunks(chunks);
  const initialGzipBytes = sumBytes(initial);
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

  const cap = (name, measured, limit, unit = 'B gzip') => {
    if (measured > limit) failures.push(`${name} is ${measured} ${unit}, over the budget of ${limit} by ${measured - limit}.`);
  };
  const chartClosure = staticClosure(chunks, chunks.filter((c) => c.moduleIds.some(isChartModule))).filter((c) => !initial.includes(c));
  const chartGzipBytes = sumBytes(chartClosure);
  // Keep the existing chunk diagnostic, without a duplicate closure failure for the same bytes.
  if (!chart || chartGzipBytes !== chart.gzipBytes) cap('Chart closure', chartGzipBytes, budget.chartChunkGzipBytes);
  const widgets = staticClosure(chunks, chunks.filter((c) => c.moduleIds.some((id) => /\/src\/(features\/overview\/|.*[Ss]parkline)/.test(id.replaceAll('\\', '/')))))
    .filter((c) => !initial.includes(c) && !chartClosure.includes(c));
  const motion = chunks.filter((c) => c.moduleIds.some((id) => /\/node_modules\/(motion|framer-motion|motion-dom|motion-utils)\//.test(id.replaceAll('\\', '/'))));
  const widgetsGzipBytes = sumBytes(widgets);
  const motionGzipBytes = sumBytes(motion);
  cap('Widgets', widgetsGzipBytes, budget.widgetsGzipBytes);
  cap('Motion', motionGzipBytes, budget.motionGzipBytes);

  const initialPackages = new Set(initial.flatMap((c) => c.moduleIds).map(modulePackageName));
  const added = runtimeDependencies.filter((name) => initialPackages.has(name) && !budget.dependencyOffset.initialDependencies.includes(name));
  if (added.length) cap(`Dependency offset (${added.join(', ')}) initial route`, initialGzipBytes, budget.dependencyOffset.initialGzipBytes);
  const assetMeasurements = measureAssets(assets, budget, cap, failures);
  return { initial, initialGzipBytes, chart, chartGzipBytes, widgetsGzipBytes, motionGzipBytes, ...assetMeasurements, failures };
}

function measureAssets(assets, budget, cap, failures) {
  const uniqueAssets = [...new Map(assets.map((asset) => [asset.fileName, asset])).values()];
  const html = uniqueAssets.filter((a) => a.fileName.endsWith('.html'));
  const css = uniqueAssets.filter((a) => a.fileName.endsWith('.css'));
  if (!html.length) throw new Error('Missing emitted HTML');
  if (!css.length) throw new Error('Missing emitted CSS');
  const fonts = uniqueAssets.filter((a) => a.fileName.endsWith('.woff2'));
  const fontFromHref = (href, base) => {
    const url = new URL(href, new URL(base, ASSET_ORIGIN));
    const fileName = decodeURIComponent(url.pathname.slice(1));
    const font = fonts.find((asset) => asset.fileName === fileName && url.origin === ASSET_ORIGIN);
    if (!font) throw new Error(`Missing font asset ${fileName}`);
    return { font, url: url.href };
  };
  const declaredFontUrls = new Set();
  for (const sheet of css) {
    for (const source of fontFaceSources(sheet.source)) {
      for (const match of source.matchAll(/url\(\s*["']?([^\s"')]+\.woff2(?:[?#][^\s"')]*)?)["']?\s*\)/gi)) {
        declaredFontUrls.add(fontFromHref(match[1], sheet.fileName).url);
      }
    }
  }
  const fontBytes = sumBytes(fonts, 'bytes');
  const cssGzipBytes = sumBytes(css);
  cap('Font total', fontBytes, budget.fonts.totalBytes, 'B');
  for (const font of fonts) cap(`Font file ${font.fileName}`, font.bytes, budget.fonts.fileBytes, 'B');
  cap('CSS', cssGzipBytes, budget.cssGzipBytes);
  let preloadCount = 0;
  for (const page of html) {
    const document = JSDOM.fragment(String(page.source));
    for (const link of document.querySelectorAll('link[rel~="preload"][as="font"]')) {
      preloadCount++;
      if (link.getAttribute('type') !== 'font/woff2' || !link.hasAttribute('crossorigin') || !['', 'anonymous'].includes(link.getAttribute('crossorigin'))) {
        failures.push('Font preload attributes must match font/woff2 and anonymous CORS.');
      }
      const { font, url } = fontFromHref(link.getAttribute('href'), page.fileName);
      if (!declaredFontUrls.has(url)) failures.push(`Font preload ${font.fileName} has no matching @font-face URL: ${url}.`);
      cap(`Font preload ${font.fileName}`, font.bytes, budget.fonts.preloadBytes, 'B');
    }
  }
  cap('Font preload count', preloadCount, budget.fonts.preloadCount, 'links');
  return { fontBytes, cssGzipBytes, preloadCount };
}
function fontFaceSources(source) {
  const sources = [];
  parse(String(source), { from: undefined }).walkAtRules(/^font-face$/i, (rule) => {
    rule.walkDecls(/^src$/i, (declaration) => sources.push(declaration.value));
  });
  return sources;
}

export function validateBudget(budget) {
  const numeric = {
    initialRouteGzipBytes: budget?.initialRouteGzipBytes, chartChunkGzipBytes: budget?.chartChunkGzipBytes,
    cssGzipBytes: budget?.cssGzipBytes, widgetsGzipBytes: budget?.widgetsGzipBytes, motionGzipBytes: budget?.motionGzipBytes,
    'fonts.totalBytes': budget?.fonts?.totalBytes, 'fonts.fileBytes': budget?.fonts?.fileBytes,
    'fonts.preloadCount': budget?.fonts?.preloadCount, 'fonts.preloadBytes': budget?.fonts?.preloadBytes,
    'dependencyOffset.initialGzipBytes': budget?.dependencyOffset?.initialGzipBytes,
  };
  for (const [name, value] of Object.entries(numeric)) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid budget ${name}: ${value}`);
  }
  if (!Array.isArray(budget.dependencyOffset.initialDependencies) || budget.dependencyOffset.initialDependencies.some((name) => typeof name !== 'string' || !name.length)) {
    throw new Error('Invalid budget dependencyOffset.initialDependencies');
  }
}
