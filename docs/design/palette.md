# Command palette upgrade

## Problem Statement

The existing command palette opens destinations, forms and node overviews, but substring-only matching requires operators to remember the right wording and word order. It cannot offer actions for the channel or peer currently being inspected.

The global shortcut also interrupts editing and can compete with another modal. Improving discovery must not weaken capability gating, bypass operation review, or change the palette’s existing URL and browser-history behavior.

## Solution

Upgrade the existing palette with ranked fuzzy matching, contextual entry points for closing the inspected channel or disconnecting the inspected peer, and interaction-aware shortcut handling.

Retain the shared command registry, shared accessible palette component, existing appearance and navigation-only contract. Selecting an action opens its workflow; it never creates or confirms an operation.

## User Stories

1. As an operator, I want exact command names to rank first, so that familiar commands remain predictable.
2. As an operator, I want prefixes and abbreviations to find commands, so that I can navigate with fewer keystrokes.
3. As an operator, I want minor typing mistakes to produce useful matches, so that I do not have to restart my search.
4. As an operator, I want query words to match in either order, so that I can search naturally.
5. As an operator, I want existing keywords and synonyms to remain searchable, so that I can use familiar terminology.
6. As a returning operator, I want recently selected commands to break otherwise equal matches, so that repeated navigation is faster.
7. As an operator, I want an empty query to retain the existing forms-first ordering, so that opening the palette remains familiar.
8. As an operator inspecting a closable channel, I want a contextual close-channel command, so that I can open its close workflow without leaving the inspector first.
9. As an operator inspecting a connected Lightning peer, I want a contextual disconnect command, so that I can open the workflow for that specific peer.
10. As an operator, I want contextual commands to identify their resource, so that I know which channel or peer will be used.
11. As an operator, I want stale or missing inspector selections to produce no actionable resource command, so that I cannot accidentally target another record.
12. As a read-only operator, I want blocked commands to retain their disabled state and reason, so that search does not imply permission I lack.
13. As an operator, I want unsupported commands to remain absent, so that the palette reflects the selected node’s available surfaces.
14. As an operator, I want palette selections only to open workflows, so that creating or confirming an operation always requires a separate explicit action.
15. As an operator typing into an input, textarea or editable document, I want Ctrl/⌘K left to that editing context, so that the palette does not interrupt my work.
16. As an operator using an input method editor, I want composition left uninterrupted, so that partially composed text is not lost.
17. As an operator using another dialog, I want its interaction ownership respected, so that the palette does not stack over it or steal focus.
18. As a keyboard user, I want a previously handled shortcut left alone, so that local controls can own their shortcuts.
19. As a keyboard user, I want repeated shortcuts not to duplicate history entries or replace the original focus-return target, so that dismissal remains predictable.
20. As a phone user, I want the same matching and contextual commands through supported palette entry points, so that the upgrade does not depend on a desktop keyboard.
21. As a phone user, I want results to remain scrollable and touchable with the keyboard visible, so that I can select any command.
22. As an operator, I want opening and dismissing the palette to preserve filters, selection, hash and scroll position, so that searching does not disturb my workspace.
23. As an operator, I want Back, Forward and a cold-loaded palette URL to retain their existing behavior, so that navigation remains addressable.
24. As a screen-reader user, I want result counts, active options and disabled reasons announced accurately, so that ranked search remains understandable.
25. As a keyboard user, I want Escape to dismiss the palette and restore appropriate focus, so that I can resume my previous task.
26. As an operator switching nodes, I want the existing overview destination and confirmation-in-flight lock preserved, so that this upgrade does not change node-switching semantics.

## Implementation Decisions

- **Extend, do not replace.** Keep the existing navigation registry, capability helpers, query options, router, URL codec and shared command-palette primitives.
- **Dependency-free matching.** Introduce one small pure ranking module. Normalize case and whitespace, tokenize the query, and match every token independently against command labels and keywords, without requiring query-word order.
- **Match quality.** Prefer exact labels, then label-word prefixes, contiguous matches and compact subsequences. Add a bounded single-edit fallback for tokens of at least four characters, covering one insertion, deletion, substitution or adjacent transposition. Do not promise arbitrary typo correction.
- **Ranking signals.** Label matches outrank keyword-only matches; smaller subsequence gaps and fewer typo corrections rank higher. Session-only recency breaks equal textual scores, followed by stable registry order. Record recency only after an enabled command is selected. Do not persist resource identifiers or search text.
- **Empty query and grouping.** Preserve existing forms-first ordering for an empty query. For nonempty queries, order groups by their strongest matching item and rank items within each group. Preserve group labels and render each command once.
- **Shared-component integration.** The installed palette exposes a boolean filter, not a scoring callback. Track query changes through its supported input extension and supply ranked items plus the matching predicate; do not treat a numeric score as a boolean filter. Preserve built-in combobox behavior, grouping, disabled-option handling and result announcements.
- **Context derives from the actual inspector.** Resolve the validated selection against the current node’s loaded, filtered and paginated resource data. Do not infer context from a selection parameter alone. Reuse existing query options/cache rather than introducing independent fetching or scanning other pages.
- **Channel eligibility.** Offer close-channel only when the selected channel exists and satisfies the existing closability predicate. Apply the existing close capability block and reason.
- **Peer eligibility.** Offer disconnect only for an existing, connected Lightning peer. Apply the existing disconnect capability block and reason. Bitcoin peer monitoring does not gain a disconnect command.
- **Resource identity.** Use existing resource labels/identifier presentation for contextual command names and include resource identifiers in searchable metadata. Clear contextual commands when the inspector, node or selected resource changes.
- **Close-channel navigation.** Open the existing resource-specific close form, retaining relevant list context and removing the palette flag. The form remains responsible for validation and explicit review creation.
- **Disconnect navigation requires a safe entry point.** The current disconnect button creates an operation review directly; there is no resource-specific disconnect-entry route. Add a minimal addressable entry for the selected peer with an explicit review-creation control, reusing the existing disconnect operation submission and review flow. The palette only navigates there. Keep the inspector button’s existing behavior unchanged.
- **Shortcut eligibility.** Reject already-prevented events, repeats, composition events, unsupported modifier combinations and events originating in editable inputs, textareas, selects, contenteditable regions or editable textbox roles. Check the event’s composed ancestry so nested editable descendants are covered.
- **Modal ownership.** Another open modal blocks global palette opening regardless of the event target. Leave that event unprevented and preserve the modal’s focus and state. An already-open palette is not toggled, reopened or given another history entry.
- **Prevent default only on acceptance.** Call prevention only when an eligible shortcut actually requests opening.
- **Preserve existing behavior.** Retain URL-driven opening, push/back dismissal, Forward reopening, cold-load replacement dismissal, selection replacement navigation, focus restoration, existing touch targets, styling, node overview switching and confirmation locks.

## Testing Decisions

- Test observable results, navigation, accessibility and network effects—not scoring constants, component internals or private state.
- Add table-driven Vitest tests for the pure scorer: exact-versus-prefix ordering, keywords, reversed query words, subsequences, bounded typo cases, short-token restrictions, normalization, nonmatches, deterministic ties, recency tie-breaking and unchanged empty-query order.
- Test shortcut scope rules with Vitest and DOM keyboard events at the existing palette-hook integration boundary: ordinary targets, editable descendants, composition, prevented events, repeats, modifiers, another modal and an already-open palette.
- Extend `src/features/shell/palette-url.test.tsx` using its existing `renderApp` and memory-history seam. Cover Back/Forward, cold loading, filter/selection/hash retention, focus return and replacement navigation after selection.
- Use `src/api/node-queries.test.ts` as prior art for concise table-driven boundary tests. Reuse query-option contracts rather than asserting a new cache implementation.
- Exercise contextual commands through rendered inspectors: eligible channel, nonclosable channel, connected/disconnected peer, absent selected record, pagination/filter changes, capability blocks, node changes and Bitcoin monitoring.
- Assert that opening the palette and selecting either contextual command produce **no operation-creation or confirmation requests**. Explicit interaction in the destination workflow must be required before review creation.
- Cover the shared component’s integration behavior: ranked visible order, matching across label and keywords, group order, arrow navigation, Enter, disabled options, empty results, result-count announcements and valid active-option references after reordering.
- Extend Playwright coverage using the Palette row in `docs/visual-qa.md`: empty query, filtered/no results, arrow navigation/Enter, Escape/focus return and first/last-result scrolling. Include contextual inspectors, another owning dialog, phone touch targets and keyboard clearance.
- Follow the documented viewport and enlarged-text matrix with isolated Chromium contexts and synthetic API data. Check focus containment, visible focus, overflow and accessibility without introducing screenshot-diff assertions.
- Implementation completion requires `npm run verify`; passing automation does not replace the documented manual visual-QA checks.

## Out of Scope

- Palette restyling, visual redesign, shell redesign or new phone navigation controls.
- Any palette action that creates, authorizes, confirms or executes a money or node operation.
- New backend endpoints or operation kinds.
- Changing node switching to preserve the current section.
- Persistent command history, cross-session personalization or search telemetry.
- A general-purpose fuzzy-search engine or arbitrary typo correction.
- Redesigning existing operation review and confirmation flows.

## Further Notes

The key implementation discrepancy is disconnect: channel closing already has a resource-specific form route, but disconnect currently starts with a mutating inspector button and only then navigates to review. Calling that button’s submission logic from the palette would violate the navigation-only requirement. A minimal nonmutating disconnect entry is therefore necessary; existing review creation must remain behind an explicit control.

The shared palette’s boolean filter alone cannot implement ranking. Verify that supplied item order, internal registration order, keyboard navigation and announcements remain aligned when integrating ranked results.

Seams: one new pure command-ranking module; existing `usePalette`/`renderApp` keyboard-and-history boundary, existing inspector/query fixtures, existing operation-request interception, and the existing Playwright palette journey.
</subagent>