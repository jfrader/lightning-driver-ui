# Cursor-only loading system

## Problem Statement

Loading currently has inconsistent scope and feedback. Query and lazy-content fallbacks render three skeleton rows, including inside lists, widgets and operation sheets. Route-code loading instead renders an invisible accessible status after the router’s pending delay.

Existing view transitions crossfade the whole root and deliberately retain the previous screen’s paint. Simply replacing skeletons with a cursor would neither produce the required blank page-content interval nor keep headers consistently visible. Some screens also return their loading fallback before rendering their normal structure.

Users need immediate, restrained feedback that distinguishes entering a page from updating a region of an already usable page.

## Solution

Use one blinking block cursor for page-level loading. Keep the shell, navigation and destination page header visible. Fade out the outgoing page body, show the cursor over the otherwise blank content region, then fade in the destination body when its blocking prerequisites settle.

The cursor appears immediately when a page transition starts and remains visible through its loading transition. There is no appearance threshold or artificial minimum loading duration.

Inspectors, list pagination and widget cards use local, nonanimated feedback instead: retain applicable previous content, dim its chrome and mark the region busy. Where no previous content exists, show a short literal loading status inside the existing region. Remove skeletons throughout these loading surfaces without changing mutation or button feedback.

## User Stories

1. As a desktop user, I want navigation and the shell to remain visible while a page loads, so that I retain my bearings.
2. As a phone user, I want the header, sibling navigation and bottom tabs to remain available during loading, so that I can change destination without waiting.
3. As a navigating user, I want the destination page header to render independently of its data, so that I know which page is opening.
4. As a navigating user, I want old content to fade out beneath an immediately visible cursor, so that the transition acknowledges my action without a silent interval.
5. As a user on a slow connection, I want a blinking cursor over a blank page body, so that I can distinguish loading from an empty result.
6. As a user opening cached content, I want the transition to finish promptly without an imposed loading hold, so that caching remains useful.
7. As a user opening an uncached route chunk, I want the same page-level feedback before its code arrives, so that code loading does not look like an unresponsive application.
8. As a user whose route code arrives before its data, I want one continuous loading state, so that I do not see duplicate indicators or a gap between phases.
9. As a user navigating rapidly, I want only the latest destination to appear, so that an earlier response cannot restore the wrong page.
10. As a list user, I want pagination to retain the previous snapshot while the next page loads, so that the list does not flash blank.
11. As a list user, I want retained rows to remain distinguishable from the requested snapshot, so that I do not act on them as though the next page has arrived.
12. As an inspector user, I want loading to stay inside the inspector, so that opening details does not blank the list.
13. As an inspector user, I want retained details never to impersonate a different selected record, so that I can trust the identity shown.
14. As an overview user, I want independently loading cards to preserve the rest of the overview, so that one widget does not block the page.
15. As a monitoring user, I want periodic refreshes to preserve readable observations and their timestamps, so that normal polling does not repeatedly interrupt my work.
16. As a screen-reader user, I want a concise loading announcement and a correctly scoped busy region, so that I understand what is unavailable.
17. As a screen-reader user, I want code loading and data loading announced as one page-loading episode, so that I do not hear redundant messages.
18. As a keyboard user, I want the decorative cursor to stay outside the tab order, so that loading adds no meaningless focus stop.
19. As a keyboard user, I want unavailable outgoing content to stop accepting interaction, so that I cannot activate controls for the previous page.
20. As a reduced-motion user, I want a steady cursor and immediate content replacement, so that loading feedback does not blink or crossfade.
21. As a light- or dark-theme user, I want the cursor to use the current foreground color, so that it remains consistent and visible.
22. As a forced-colors user, I want loading feedback to remain perceptible, so that it does not depend on an author-defined color.
23. As a user on any viewport, I want the cursor to occupy no layout space, so that its appearance does not move headers or controls.
24. As a user submitting an action, I want existing button loading and disabled behavior preserved, so that submission feedback remains attached to the action.
25. As a user encountering a failure, I want the cursor replaced by the appropriate error and recovery controls, so that loading does not continue indefinitely.
26. As a user receiving an empty result, I want the normal empty state to replace loading, so that absence of records is not mistaken for unfinished work.
27. As a user retrying a failed page load, I want the same page-loading feedback, so that retry behavior is predictable.
28. As a user returning through browser history, I want the same scope and timing rules as ordinary navigation, so that loading behavior remains consistent.

## Implementation Decisions

- Introduce one shared pending-region boundary with page and local-region modes. Reuse it through existing route, query, suspense and list seams rather than creating independent loading implementations.
- Page mode is triggered by a committed page-navigation intent with unresolved route code, route prerequisites or blocking page data. Preloading on hover or focus does not trigger visible loading.
- Page loading is not equivalent to “any query is fetching.” Background refetches, polling, inspectors, pagination, filters and independently loading widgets do not blank the page.
- An initial list-page visit uses page mode for its blocking list data; subsequent changes within that mounted list use local mode. A full-page operation detail uses page mode, whereas the same resource inside a sheet uses local mode.
- Independently queried overview cards remain local regions. Their pending states are not aggregated into a whole-page blocker.
- Preserve shell and navigation outside the transitioning body. Render destination header metadata outside lazy screen code and blocking data branches so that chunk loading cannot remove the header. Headers must not invent data-dependent facts.
- Rework the existing root-wide crossfade into a content-body transition. Existing transition behavior must not retain old page paint behind the cursor throughout a slow load or animate the shell and header.
- The cursor is an absolute CSS rectangle, 8×16px with a 2px radius, positioned 14px from the top and 10px from the left of its page-body wrapper. Its color comes from the active theme’s semantic foreground.
- Start at full opacity and repeat a soft one-second blink from 1 to 0.2 and back using cubic-bezier(.25,.46,.45,.94) while active, with no cycle limit. Only the cursor uses this rhythm; both body fades use the [base motion slot and standard easing](tokens-motion.md#motion-vocabulary).
- Show the cursor immediately at the start of an actual page transition, including while outgoing content fades out. Keep it above transition layers until incoming content finishes fading in.
- Apply no appearance delay and no artificial minimum hold. Ready or cached content proceeds directly into its incoming transition; it need not display a complete blink or a manufactured blank pause. This honors Fran’s explicit preference over Linear’s delayed-caret policy.
- Coordinate route-code and query readiness as one page-loading episode. Neither a lazy-to-query handoff nor overlapping prerequisites may remove and recreate the indicator.
- Cancel superseded loading episodes when navigation changes. Completion of an older request must not reveal stale content or clear the latest destination’s pending state.
- Preserve the content wrapper’s layout footprint during a pending transition. The absolute cursor must not create height, shift the shell or cause a collapse-and-expand scroll jump. Normal differences between completed page heights remain allowed.
- Retain previous content only for the same node, resource and region. Keep text at full opacity in its semantic color with at least 4.5:1 contrast against its background, including errors and observation times. While showing retained content, display the region’s polite loading label above it without shifting the rows. Mute only surfaces, borders, dividers, markers and icons. Leave forced colors intact.
- For local loads without applicable previous data, retain the region’s frame and heading and show a short literal status such as “Loading payments…”. Do not introduce local block cursors, spinners or replacement skeletons.
- Retained list snapshots remain explicitly previous data until replacement succeeds. Preserve their actual observation timestamps; do not relabel them as the requested page. Prevent stale row actions and duplicate pager requests while allowing navigation away.
- Never retain data across node boundaries. For a changed inspector selection, use the new selection’s identity with a local loading status rather than displaying the old record’s details under it.
- Keep periodic refreshes nonblocking and visually stable. Existing “Observed…” stamps and stale/error notices remain authoritative; ordinary monitoring refreshes do not trigger page cursors or repeated dimming.
- Provide one persistent polite live-status channel per active page-loading episode, with a concise destination-specific message. Mark the affected region busy and keep the decorative rectangle hidden from assistive technology. Local statuses are scoped to their own region.
- Keep live announcements outside content hidden during transitions and outside the busy subtree that could defer their delivery. Do not announce every blink or ordinary background polling.
- The cursor never receives focus. Outgoing page controls become unavailable when navigation starts; existing route, skip-link and inspector focus behavior remains responsible for usable focus placement.
- Under reduced motion, disable cursor blinking and both content fades. Show a steady full-opacity cursor while prerequisites remain unresolved, then replace it directly with content or an error.
- Errors, missing-resource states and empty results terminate loading. Render existing recovery or empty-state UI in the affected scope, retaining stale-data error behavior where applicable.
- Remove the skeleton-rendering implementation of LoadingState and migrate its consumers according to their page or local scope; do not globally substitute a cursor at every existing call site.
- Retain RoutePending as a thin route adapter to the shared boundary rather than an independent invisible fallback. Remove the current delayed-only presentation policy for page loading, while ensuring nested sheet routes use local feedback.

## Testing Decisions

- Test observable behavior: what remains visible, what becomes unavailable, which status is announced, whether content is retained, and which destination eventually appears. Avoid assertions on internal hook state, component nesting or generated style names.
- Use Vitest for the shared pending-region lifecycle and accessibility contract: immediate entry, overlapping code/data phases, ready/error exit, superseded navigation, local-versus-page behavior, and one announcement per episode. Use controlled promises and clocks rather than real-time sleeps.
- Follow the focused, deterministic style of `src/api/node-queries.test.ts` and `src/api/validators.test.ts`. Extend query-option tests only if retention behavior changes; do not duplicate existing key-isolation coverage.
- Use Playwright for router integration, lazy chunks, cached navigation, content transitions, computed geometry, theme color, reduced motion, keyboard access and retained list/inspector behavior. Browser rendering—not jsdom—owns animation and layout evidence.
- Extend existing journeys in `tests/browser/*`, particularly `preload.spec.ts`, `list-freshness.spec.ts`, `refresh.spec.ts`, `page-headers.spec.ts`, `drawer-stability.spec.ts` and `operation-transitions.spec.ts`, where their existing scenarios fit.
- Reuse `tests/browser/synthetic-api.ts` and `monitoring-api.ts`. Gate responses explicitly to hold genuine pending states; separately gate a built route chunk to exercise code loading before screen code exists.
- Cover slow initial navigation, fast responses, warm-cache navigation, delayed chunk followed by delayed data, rapid navigation away, retry, empty completion and terminal failure. Verify cursor continuity across the chunk-to-data handoff.
- Assert that preloading alone produces no loading UI and that a cached navigation has no artificial loading hold. Do not require a full animation cycle for a fast load.
- Exercise initial list-page loading separately from next/first-page and filter changes. Verify retained rows, pending interaction restrictions, correct replacement, expired-cursor recovery and unchanged node isolation.
- Exercise a widget’s initial load and refresh, an inspector selection change, a sheet’s query fallback, and monitoring polling. None may activate the page cursor or blank unrelated content.
- Verify cursor dimensions, wrapper-relative position, theme-derived color and lack of layout contribution. Check transition layering in Chromium and correct pending behavior when view transitions are unavailable.
- Test reduced-motion and forced-colors modes. Check that reduced motion removes blinking and fades without removing loading feedback.
- Verify accessible status text and busy scope automatically; manually check announcement continuity and absence of duplicate route/query announcements with a screen reader. DOM assertions alone do not prove speech output.
- Apply the relevant `docs/visual-qa.md` matrix: desktop and phone widths, breakpoint neighbors, short landscape, normal and 200% text, dark/light themes, keyboard and painted-focus review, overflow and unsuppressed accessibility checks. Record pending and completed states separately.
- Run `npm run verify` as the implementation gate. Automated success does not replace the documented manual visual-QA verdict.

## Out of Scope

- Changing mutation, submission, invoice-decode button, authentication-action or confirmation-button pending/disabled behavior.
- Restyling the shell, navigation, page headers, tables, cards or inspectors beyond loading integration and transition scope.
- Replacing existing empty states, error messages, retry actions or expired-list recovery.
- Changing API contracts, query-key identity, polling intervals, freshness semantics or operation lifecycle rules.
- Changing route URLs, selection/search persistence, navigation hierarchy or inspector layout breakpoints.
- Adding a progress bar, percentage estimate, global network indicator or synthetic loading duration.
- Redesigning unauthenticated bootstrap before a shell exists. Preserve its accessible loading/error handling without fabricating authenticated navigation.
- Publishing tracker issues, implementing code or producing visual artifacts as part of this specification.

## Further Notes

- Linear’s implementation-verified alternative delays its caret by one second and holds loads finishing between 900 and 1500ms until 1500ms to suppress flicker. This specification adopts its geometry and soft blink, but deliberately rejects those timing rules: Fran requires immediate, continuous cursor feedback.
- On phones, the cursor belongs below the page header inside the body wrapper—not at the viewport origin, over sibling navigation or beside bottom tabs. Retain existing safe-area and fixed-navigation clearances.
- Inspectors remain beside lists at wide widths and stacked below them otherwise. Local loading must preserve that distinction and existing focus/scroll behavior without creating a second page-level cursor.
- The current shared content wrapper surrounds the route outlet, including page-owned headers. It is an integration anchor, not yet the required body-only boundary; header separation and lazy-route metadata are necessary parts of the implementation.

Seams: One new shared pending-region boundary, including its coordinated lifecycle; reuse ContentRegion, RoutePending, existing query/Suspense fallbacks and PagedList as adapters, and existing synthetic HTTP/chunk interception as the browser test boundary.
</subagent>
