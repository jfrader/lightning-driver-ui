# Perf & bundle guardrails

## Problem Statement

The Lightning Driver redesign introduces custom fonts, six overview widgets, sparklines, and richer motion. Without explicit limits, these additions can slow navigation, compete with essential content on phones, and cause text or cards to move while loading.

The existing bundle gate protects initial JavaScript and the lazy chart chunk, but does not budget font assets, CSS, or the combined cost of new lazy widgets.

## Solution

Keep the current initial-JavaScript ceiling, deliver a narrowly scoped self-hosted font set, use lightweight SVG sparklines, and implement new motion with browser-native capabilities. Extend the existing budget gate to cover fonts, CSS, and aggregate widget payloads, alongside browser checks for deferred loading, stable geometry, and reduced motion.

## User Stories

1. As an operator, I want the redesigned pages to remain fast, so that checking my node does not become slower.
2. As a phone user, I want essential content to load before optional visualizations, so that I can act on a constrained connection.
3. As an overview user, I want six widgets without six independent visualization runtimes, so that the dashboard remains lightweight.
4. As an operator, I want text to appear while fonts load, so that network delays do not hide information.
5. As an operator, I want font replacement to preserve layout, so that controls do not move while I use them.
6. As an English-locale user, I want numbers and punctuation to render correctly, so that amounts remain readable.
7. As a German-locale user, I want localized amounts and German characters to fit correctly, so that font optimization does not break my locale.
8. As a returning user, I want font requests to reuse the same emitted assets, so that navigation does not download duplicate faces.
9. As a payments user, I want overview visualizations to remain unloaded, so that unrelated features do not increase my navigation cost.
10. As an overview user, I want deferred widgets to reserve their space, so that loading them does not displace nearby content.
11. As a reduced-motion user, I want immediate state changes without decorative animation, so that the redesign respects my preference.
12. As a reduced-motion user, I want no additional motion-library payload from this redesign, so that an unused effect does not cost extra bandwidth.
13. As a keyboard user, I want controls to work before decorative effects finish, so that animation never delays an action.
14. As a developer, I want budget failures to identify the exceeded limit, so that regressions are actionable.
15. As a reviewer, I want dependency costs measured in the production build, so that package-size claims do not conceal shipped payload.
16. As a maintainer, I want CI to reject budget and loading-boundary regressions, so that later changes preserve these guarantees.

## Implementation Decisions

- **Measured baseline:** `npm run budget -- --top 15` passed against the current checkout. All JavaScript measurements below use the existing hash-normalized, gzip-level-9 method; kB means 1,000 bytes.
  - Initial JavaScript: **237,237 B**, against a recorded budget of **237,481 B**.
  - Effective initial ceiling: **238,668 B**, including the existing 0.5% tolerance. Remaining headroom is **244 B** below the recorded budget, or **1,431 B** below the effective ceiling.
  - Lazy ShareBarChart chunk: **86,859 B**, exactly its **86,859 B** cap; no remaining headroom.
  - Other lazy chunks: **70**; the largest is remote-signer at **29,039 B** gzip.
  - Emitted CSS: **3,037 B** gzip, **11,367 B** uncompressed.
  - No WOFF2 assets were emitted. Application typography currently uses shared sans and mono theme tokens; no application font-face declaration or font preload was found.

- **Do not increase the initial-JavaScript budget.** Preserve the recorded **237,481 B** baseline and **238,668 B** effective ceiling. Font delivery receives a separate asset allowance rather than being hidden inside a JavaScript increase.

- **Self-host fonts through Fontsource.** Ship only the selected sans family and, if the visual design requires it, its chosen mono companion—not every candidate. Use WOFF2, normal style, sans weights **400, 500, and 600**, and mono weights **400 and 500**. Do not ship italics, additional weights, or decorative axes without demonstrated usage.

- **Prefer explicit static faces initially.** Compare their combined emitted size against a weight-axis-only variable alternative after selecting the family. Use the variable alternative only when it is smaller for the required weights; do not include both. Package installation size is not the delivery measurement.

- **Subset by actual character coverage.** Start with Latin subsets supporting English and German, numerals, locale punctuation, currency symbols, and symbols used by the interface. Do not reduce the mono face to digits alone: identifiers and addresses require letters. Verify coverage rather than assuming every package’s Latin subset is equivalent.

- **Font caps:** maximum **80,000 B** of unique emitted WOFF2 assets in total and **30,000 B** per file, measured as compressed font-file bytes without additional gzip. These are proposed allowances, not measured candidate sizes.

- **Preload only the critical sans face:** at most **one** font preload, no larger than **30,000 B**. Do not preload mono or secondary weights by default. The preload must reference the same emitted URL used by the font declaration, with matching font/CORS attributes.

- **Use `font-display: swap` with metric-compatible fallbacks.** Tune fallback size and vertical metrics against the selected fonts; keep explicit line boxes and stable amount/card geometry. Font-display alone does not prevent layout shift. Fonts must not block application startup, and blocked font requests must leave usable fallback text.

- **CSS cap:** introduce a hard **6,000 B gzip** aggregate cap for emitted stylesheet assets, counted once each. This permits **2,963 B** above the measured stylesheet baseline. Runtime-generated Emotion styles remain indirectly covered by JavaScript budgets and browser behavior checks.

- **Use a small shared SVG sparkline renderer.** Simple, noninteractive trend lines do not justify loading Recharts or adding another chart dependency. Handle empty, single-point, and flat series without introducing a general chart framework. Keep meaningful values available as text rather than requiring graph interaction.

- **Preserve Recharts for the existing richer chart.** Keep its **86,859 B gzip** cap and prohibit its modules from entering the initial static dependency closure. Also budget the chart’s incremental static dependency closure, excluding already-counted initial modules, so splitting library code into another chunk cannot evade the cap.

- **Widget cap:** allow at most **20,000 B gzip combined** for the six new overview widgets, their sparklines, and their incremental static dependencies, excluding initial JavaScript and the separately budgeted existing chart. Count shared chunks once. This is an aggregate allowance, not six separate 20 kB allowances.

- **Defer visualization code at meaningful boundaries.** Non-overview pages must not request overview widget chunks. Above-the-fold overview content may load immediately; below-the-fold visualization code loads when approaching the viewport. Reserve dimensions and preserve visible summaries during loading or failure.

- **Use CSS transitions/animations and narrowly scoped WAAPI for new effects.** Prefer transform and opacity changes; avoid per-frame React state and continuous decorative loops. Share timing/easing configuration. Palette matching remains dependency-free, and the cursor remains CSS.

- **Motion is already present transitively.** The initial vendor-motion chunk measures **47,642 B gzip**, supplied through the existing UI dependency. Choosing native motion does not remove those bytes. Add no new motion dependency and cap the existing motion payload at **47,642 B gzip**, counting its modules across chunks if splitting changes.

- **Reduced motion adds no new animation runtime.** Skip decorative WAAPI work and disable decorative CSS animation when requested. Existing shared-library motion bytes may still download; this spec does not promise a motion-free baseline bundle.

- **Dependency additions require offsets.** Any new runtime dependency must remove at least its measured incremental gzip cost from the same budgeted area. Lazy-loading a dependency is not an offset. Font assets use the explicit font allowance. Budget increases require a separately justified decision, not automatic baseline recording.

## Testing Decisions

- **The production budget script is the authoritative byte gate.** Extend it to enforce the new asset and dependency-closure caps while retaining existing normalization and initial-route tolerance. Missing expected outputs, invalid budget configuration, and exceeded limits must fail with the measured amount and named cap.

- **Keep enforcement in `npm run verify`.** The current CI workflow already runs this command, including the budget gate and browser tests. Extend that existing gate rather than creating an independent performance pipeline.

- **Test observable gate outcomes.** Extend the existing budget-logic tests with exact-limit passes and one-byte-over failures for fonts, CSS, widgets, and motion. Cover shared-dependency deduplication, oversized secondary chunks, missing assets, and eager chart imports. Tests should prove that moving bytes between chunks cannot bypass a limit.

- **Extend existing Playwright lazy-loading coverage.** The current overview test verifies no ShareBarChart request on Payments and one request after opening Overview. Add equivalent checks for new widget boundaries and below-the-fold visualizations. Do not rely exclusively on hashed filenames.

- **Test font loading before and after the swap.** Intercept font requests, render fallback text, capture geometry, then release the fonts and await readiness. Check headings, amounts, controls, and widget bounds in **en-US and de-DE**, including German characters and large formatted values. Also test font-request failure.

- **Use existing layout-shift instrumentation as prior art.** The drawer stability tests already observe layout shifts and long tasks. For controlled font/widget loading, require cumulative layout-shift contribution of at most **0.01**, and no change to selected control/card bounds greater than **1 CSS pixel**.

- **Use existing browser projects:** **390 × 844** phone and **1280 × 800** desktop. Exercise cold navigation, deferred widget loading, and interaction while fonts are pending. Check horizontal overflow and stable placeholders.

- **Extend existing reduced-motion tests.** Verify final state appears without decorative animation or active redesign-owned WAAPI effects, and that interactions remain available immediately. Do not claim that reduced-motion preferences eliminate the existing vendor-motion request.

- **Keep timing smoke tests diagnostic initially.** Collect navigation, long-task, and layout-shift evidence under a documented phone CPU/network profile. Do not invent blocking wall-clock or Lighthouse thresholds without a repeatable baseline. Deterministic byte, request-boundary, and geometry assertions are the merge gates.

## Out of Scope

- Backend, database, or API performance.
- Image optimization beyond font assets.
- Service-worker, offline, or caching-policy changes.
- Replacing Recharts throughout the application.
- Removing the shared UI library’s existing motion dependency.
- Selecting the final visual typeface or redesigning widget behavior.

## Further Notes

The final family remains a design decision among Geist/Geist Mono, Inter, Instrument Sans, and IBM Plex Sans. The **80,000 B total font allowance**, **30,000 B per-file cap**, and static-versus-variable choice must be checked against the selected packages’ actual emitted assets. Do not silently raise limits if a candidate exceeds them.

Fontsource’s current [installation](https://fontsource.org/docs/getting-started/install), [variable-font](https://fontsource.org/docs/getting-started/variable), and [preload](https://fontsource.org/docs/getting-started/preload) guidance supports selective imports and critical-only preloading.

The budget command performs its own production build; a separate build was unnecessary for this measurement. Only the budget command was executed—not the complete verification suite. These are measured baseline results and proposed implementation limits, not completed redesign verification.

**Seams:** Production bundle-budget/config gate invoked by `npm run verify`; browser request, font-swap geometry, and reduced-motion assertions as complementary delivery checks.
</subagent>