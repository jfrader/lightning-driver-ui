# Typography system & specimen

## Problem Statement

Lightning Driver needs a deliberate typography system for its warm near-black-and-amber interface without sacrificing financial-data precision or dense-screen readability. Fran must choose the UI typeface by seeing the actual product structure, not isolated alphabet samples or an agent’s preference.

Today, startup imports shared token CSS, shared page defaults, then application CSS. The installed shared tokens name Inter as the preferred sans family, but the application’s appearance palette overrides this with a system sans stack. The appearance provider applies these app-local tokens through `ThemeRoot` in both themes. No Fontsource dependency currently delivers a typeface.

Machine values already have a shared monospace/tabular rule; inline code also declares monospace separately. Neither explicitly disables identifier ligatures. The current screenshots establish the relevant hierarchy: compact navigation and status metadata, prominent balances, dense tables, long inspector identifiers, payment-review totals, and phone channel rows above fixed bottom navigation.

## Solution

First build a cheap, standalone HTML specimen comparing four UI families against identical, representative Lightning Driver screens. Include desktop and phone layouts in dark and light themes, keeping Geist Mono constant for machine values.

Fran reviews the specimen and explicitly names his choice. Only then apply that family through the application’s existing typography tokens, with locally hosted font files and browser verification. Keep the existing system typography until the choice is confirmed.

## User Stories

1. As Fran, I want to compare all four shortlisted families in real application layouts, so that I can choose based on the product rather than a specimen alphabet.
2. As Fran, I want identical content, spacing, sizes and weights across candidates, so that the comparison isolates typography.
3. As Fran, I want desktop and phone examples for every candidate, so that a desktop preference does not hide phone readability problems.
4. As Fran, I want dark and light examples for every candidate, so that my choice works across appearance modes.
5. As Fran, I want to see both ordinary labels and large financial values, so that I can judge the complete hierarchy.
6. As Fran, I want each candidate clearly named with its loaded-font status, so that I do not accidentally choose a fallback rendering.
7. As Fran, I want to communicate my chosen family explicitly, so that viewing or selecting a preview cannot silently change the application.
8. As an operator, I want navigation, headings, labels, buttons and prose to use one UI family, so that the interface feels consistent.
9. As an operator, I want amounts, fees, identifiers and exact timestamps to use a consistent data-monospace family, so that technical values remain easy to inspect.
10. As an operator, I want numeric columns to use tabular figures and right alignment, so that differences in amounts are easy to compare.
11. As an operator, I want identifiers rendered without ligatures, so that every displayed character remains distinguishable.
12. As an operator, I want full identifiers to remain readable and copyable in inspectors, so that typography does not conceal operational information.
13. As an operator, I want font loading not to move buttons, table columns or confirmation actions, so that I do not activate the wrong control.
14. As an operator, I want text to remain readable when font requests fail, so that an unavailable font cannot block my work.
15. As an operator, I want useful offline fallback stacks, so that previously available application content remains legible without font downloads.
16. As an operator, I want text to remain legible in dark, light and system appearance modes, so that changing appearance does not weaken the hierarchy.
17. As a phone user, I want labels, balances and bottom navigation to fit at narrow widths, so that important information remains accessible.
18. As a user enlarging text, I want complete labels and reachable actions at 200% text size, so that readability does not depend on normal-size text.
19. As an en-US user, I want correctly grouped numbers and readable fractional amounts, so that I can verify financial values.
20. As a de-DE user, I want locale-specific separators and dates to fit the same surfaces, so that formatting does not cause clipping or ambiguity.
21. As an operator, I want loading, empty, unavailable and error messages to retain their hierarchy, so that typography remains useful outside populated screens.
22. As a reduced-motion user, I want no new font-related animation or reveal transition, so that the font change introduces no motion requirement.
23. As an operator, I want no distracting late font-swap flashes, so that the interface stays visually stable while assets load.

## Implementation Decisions

- **Shortlist and roles:** All four candidates are SIL OFL-1.1 fonts available through Fontsource:
  - **Geist:** UI candidate, weight range 100–900; strongest integrated developer-console pairing with Geist Mono. Evaluate against the risk of resembling a default Vercel application.
  - **Inter:** UI candidate, weight range 100–900 and optical-size range 14–32; established dense-UI option with tabular figures, also documented by Linear as its UI family.
  - **Instrument Sans:** UI candidate, weight range 400–700 and width range 75–100; warmer character, without a lightweight range.
  - **IBM Plex Sans:** UI candidate, weight range 100–700 and width range 75–100; strongest instrumentation/operations character.
  - **Geist Mono:** Recommended data family for all four comparisons, weight range 100–900, with tabular spacing by design.
  - Berkeley Mono is excluded because of its license.

- **Comparison fairness:** Use normal-width faces and the same explicit type sizes, line heights, weights, content and layout constraints. Do not make individual candidates fit by shrinking text or tightening tracking. Show family-specific wrapping honestly. Do not explore optional variable axes during the initial comparison.

- **Standalone specimen:** Produce a small HTML page with local font assets, independent of the application router, authentication, API, query client and production bundle. Use synthetic data and semantic HTML rather than embedding screenshots as the comparison itself. Screenshots inform structure and hierarchy.

- **Required specimen surfaces:**
  - Overview with desktop rail, node chooser, status strip, balance groups, quick actions, recent-payment table and node/policy details.
  - Channels with filter, capacity/local/remote values and open inspector; include active, opening, unreported balances and unaccounted capacity.
  - Payment review with prominent amount, routing-fee cap, total, full recipient identifier, policy limits, technical disclosure and confirmation action.
  - Phone versions with compact header, channel rows or equivalent stacked content, sibling links and bottom navigation.
  - Compact samples of a form with validation, loading/empty/error messaging, badges, disabled controls and command-palette results.
  - Long node labels, descriptions, exact identifiers, timestamps, fractional fees and the existing longest valid financial values.

- **Specimen matrix:** Every candidate must show desktop at 1440 pixels and phone at 390 pixels, each in dark and light. Add a 320-pixel phone stress view. Provide en-US/de-DE formatting and a 200% text-size view without changing the comparison’s underlying layout rules.

- **Specimen interaction:** Provide labelled candidate sections and simple screen/theme/viewport controls. A local “Mark preference” control may highlight a candidate, but it must not update application configuration or imply approval. Fran confirms by naming the chosen family in the review conversation. Report font-load failure explicitly; never label a fallback-only rendering as a successfully loaded candidate. Keep specimen examples inert: no operational requests or payment actions.

- **Existing typography ownership:** Reuse the application palette’s sans and mono token overrides and the appearance provider’s `ThemeRoot` application seam. Apply identical family definitions in both themes. Keep document defaults, controls, overlays and shared-component descendants consistent with those app-local roles; check portal-rendered surfaces explicitly. Do not modify the shared tokens library, which also serves Maschere.

- **Role consistency:** Use sans for UI language and mono for amounts, fees, exact timestamps, wire identifiers, hashes, addresses and inline technical values. Human-readable descriptions and relative-time wording remain sans. Retain existing sizes and hierarchy for this change; do not turn the font choice into an unrelated density redesign.

- **Financial and identifier rules:** Preserve and reuse the existing shared machine-value rule. Ensure numeric table cells explicitly retain tabular figures and right alignment. Apply ligatures-off consistently to exact identifiers, including inline-code and inspector representations. Preserve full copy values and intentional list shortening.

- **Delivery:** Self-host Fontsource WOFF2 assets on the application’s own origin; no external font CDN or runtime third-party requests. Ship only the selected sans family and Geist Mono. Initially include normal weights 400, 500, 600 and 700 to cover regular text, controls and hierarchy; include genuine 400 italic for existing italic UI wording. Remove unused faces after auditing actual rendered usage. Include glyph coverage for current English copy, German characters, locale punctuation, units and financial symbols.

- **Preload:** Preload only the critical Latin regular sans and regular mono WOFF2 assets, using the exact built asset URLs and matching font-request attributes. Do not preload the entire weight/subset matrix or all four specimen families into the application.

- **Font display:** Use `font-display: optional` in the application rather than unconditional `swap`. A slow or failed download may leave that navigation on its fallback instead of causing a late reflow. Do not hide the application while waiting for fonts. Metric-adjusted fallback faces should be derived from the selected files and verified, not assigned guessed metrics. The specimen has a different purpose: load and verify each candidate before declaring its comparison ready, with an explicit loading/error state rather than flashing through an unlabelled fallback.

- **Fallback stacks:**
  - Geist → system-ui → -apple-system → Segoe UI → Roboto → Noto Sans → sans-serif.
  - Inter → system-ui → -apple-system → Segoe UI → Roboto → Noto Sans → sans-serif.
  - Instrument Sans → system-ui → -apple-system → Segoe UI → Roboto → Noto Sans → sans-serif.
  - IBM Plex Sans → system-ui → -apple-system → Segoe UI → Roboto → Noto Sans → sans-serif.
  - Geist Mono → ui-monospace → SF Mono → Cascadia Mono → JetBrains Mono → Menlo → Consolas → Liberation Mono → monospace.
  - Use only each candidate’s own family before its fallback stack; do not silently substitute another shortlisted candidate.

- **Locale:** Reuse the existing locale configuration and platform formatting. Keep exact financial precision and existing amount formatting; do not introduce hand-written separators, date names or floating-point conversions to prepare specimen content.

- **Open decision and default:** Fran’s UI-family pick remains unresolved. Geist is a candidate, not an approved default. Until Fran confirms, preserve the current application system sans and monospace stacks. After confirmation, update the app-local typography tokens and font delivery together.

- **Documentation basis:** Font delivery follows current Fontsource guidance on [specific-weight installation](https://fontsource.org/docs/getting-started/install), [critical preloads](https://fontsource.org/docs/getting-started/preload) and [font-display configuration](https://fontsource.org/docs/getting-started/display).

## Testing Decisions

- Test rendered behavior, not token-object snapshots or package names. A passing family declaration alone does not prove that the intended font file rendered.

- Extend existing browser tests using synthetic API fixtures and isolated browser contexts. With fonts available and loaded, verify the selected sans and Geist Mono faces are available and used on representative headings, controls, table amounts and identifiers. Include an inspector, command palette and operation-review surface to catch inheritance or portal gaps.

- Verify numeric behavior through rendered digit advances and table geometry: digits have equal advances, numeric cells align right, and long fractional amounts retain their full value. Check that identifier ligatures are disabled and copy operations still return the exact source value.

- Exercise cold cache, warm cache, delayed font responses and failed font requests. Observe layout shifts from before first paint rather than waiting for font completion before starting measurement. Require no font-induced movement of representative labels or action targets; retain a total layout-shift ceiling of 0.01 for deterministic fixture runs.

- Reuse `tests/browser/drawer-stability.spec.ts` as prior art for layout-shift observation, not as proof that initial font loading is already covered. Keep font-load measurements separate from route, fixture and user-triggered transitions.

- Reuse `tests/browser/layout.spec.ts`, `tests/browser/text-size.ts` and the synthetic API fixtures for normal and doubled text, en-US/de-DE, narrow-phone and desktop checks. Existing settled-font geometry tests should continue awaiting fonts before doubling text.

- Follow `docs/visual-qa.md` for the affected screen/state matrix, breakpoint neighbours, short landscape, clipping, actual focus visibility, touch targets and accessibility. Check both themes and system-theme resolution. Numeric tables may retain their designated internal scroller but must not widen the document.

- Inspect the specimen’s four-candidate matrix before Fran reviews it. Confirm that fonts actually load, comparison controls remain keyboard accessible, and candidate labels cannot be confused with application UI. Missing font or unreviewed matrix cells remain explicit gaps.

- Inspect muted text, italic unavailable states, small timestamps, uppercase section labels and ambiguous glyphs in both themes. Automated contrast results do not replace painted legibility review.

- Run `npm run verify` after applying the approved choice. Treat the screenshot collection as review evidence, not pixel-diff assertions. This read-only specification does not claim verification has run.

## Out of Scope

- Changing or publishing `@jfrader/tokens` or `@jfrader/ui`.
- Changing Maschere’s typography.
- Icon fonts or replacing existing icons.
- Variable-font axis exploration beyond what is necessary to evaluate the pick.
- A production font picker or persistent user-selectable typeface setting.
- Reworking navigation, spacing, colors, financial formatting or information architecture.
- Adding typography animations; reduced-motion requires no new behavior.
- External font services, live node access or operational actions in the specimen.

## Further Notes

The specimen is throwaway review material, not an application route or a second maintained UI implementation. Keep it only as long as useful for Fran’s decision and handoff.

Losing candidates and their assets must not enter the production dependency graph or preload set. Retain the confirmed family name and relevant acceptance evidence in the implementation handoff; retire comparison assets when no longer needed.

**Seams:** Reuse the existing appearance palette → `ThemeRoot` font-application seam, shared machine-value styling and isolated `tests/browser/*` journeys; if needed, add only one app-level typography-definition seam feeding both themes and document defaults—no per-screen font configuration.
</subagent>