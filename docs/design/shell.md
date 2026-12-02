# Shell redesign

## Problem Statement

Lightning Driver’s shell consumes substantial space without making navigation, node context and operational urgency sufficiently distinct. Desktop navigation groups are visually flat; the status strip mixes facts, preferences and actions at similar emphasis. Amber simultaneously signifies navigation, actions and financial data.

On phones, repeated section labels and uneven control density reduce usable space. The global money action has an accessible name but no visible label. Long node names, enlarged text and breakpoint transitions must remain usable without restoring a permanent third row of top chrome.

## Solution

Refine the existing authenticated shell using Linear’s navigation hierarchy and restrained interaction patterns while retaining Lightning Driver’s warm near-black surfaces, amber identity and monospace money.

Keep the established desktop rail and phone bottom navigation. Give node context, navigation, operational facts and actions distinct visual roles. Consolidate rather than add chrome, provide full light-mode parity, and preserve existing routing, capability filtering, keyboard behavior and transaction safeguards.

## User Stories

1. As a desktop operator, I want clearly separated navigation groups, so that I can find wallet, network and operation destinations quickly.
2. As a desktop operator, I want my current destination to remain unmistakable, so that I can navigate without rereading the page.
3. As an operator, I want hover, keyboard focus and current-location states to look different, so that I understand what each highlight means.
4. As an operator, I want the selected node and network visible together, so that I do not act on the wrong environment.
5. As an operator, I want to switch nodes while retaining a supported collection destination, so that I can compare equivalent information.
6. As an operator, I want unsupported destinations to fall back to the selected node’s overview, so that switching never opens an unavailable surface.
7. As an operator, I want node switching locked during an unanswered confirmation, so that I cannot leave a transaction half-confirmed.
8. As an operator with long node labels, I want complete names available in the chooser, so that similar nodes remain distinguishable.
9. As an operator, I want All nodes to remain easy to reach, so that I can return to Fleet.
10. As a phone operator, I want Overview, Wallet, Channels and More within thumb reach, so that routine navigation does not require opening a menu.
11. As a Bitcoin-node operator, I want navigation appropriate to monitoring capabilities, so that unavailable Lightning destinations do not distract me.
12. As an operator without a usable node, I want Fleet and More rather than misleading node tabs, so that I have valid recovery destinations.
13. As a phone operator, I want sibling destinations available within their section, so that I can move between related collections.
14. As a phone operator, I want repeated section titles consolidated, so that content begins sooner.
15. As a phone operator, I want the money action visibly labelled, so that I do not have to interpret an unfamiliar icon.
16. As an operator, I want access mode, connectivity and freshness separated from actions, so that I can assess the node before acting.
17. As an operator, I want stale and never-observed states stated explicitly, so that apparently normal chrome does not imply current data.
18. As an operator, I want unresolved operations visibly distinct from navigation selection, so that I recognize attention-worthy work.
19. As an operator, I want a labelled Go to entry point and an accurate keyboard hint, so that I can discover navigation shortcuts.
20. As a keyboard user, I want Control+K and Command+K to open the existing palette, so that I can navigate without reaching for a pointer.
21. As a keyboard user, I want palette selection, dismissal and focus return to remain predictable, so that shortcuts do not interrupt my workflow.
22. As a keyboard user, I want a working skip link and visible focus throughout the shell, so that repeated chrome does not obstruct access to content.
23. As an operator, I want theme and display-unit controls to retain their behavior and selected state, so that a visual refresh does not reset my preferences.
24. As a light-mode user, I want equally clear selection, warnings and text contrast, so that light mode is a complete interface rather than an inversion.
25. As a reduced-motion user, I want state changes without unnecessary movement, so that navigation remains comfortable.
26. As an operator resizing around 480px, I want controls to reflow without clipped labels, so that narrow layouts remain usable.
27. As a tablet operator crossing 768px, I want collection layout changes without premature desktop chrome, so that navigation stays consistent.
28. As an operator crossing 1024px, I want the desktop and phone shells to exchange cleanly, so that my route, node and open workflow remain intact.
29. As an operator around 1280px, I want stable content and supporting context, so that a layout threshold does not unexpectedly squeeze my task.
30. As an operator using enlarged text, I want controls to grow or wrap instead of overlap, so that every label and action remains usable.
31. As a phone keyboard user, I want focused controls clear of the bottom tabs and open overlays, so that I can complete tasks without hidden targets.
32. As an operator reading balances, I want monospace amber money retained while actions use a different treatment, so that financial values cannot be mistaken for buttons.

## Implementation Decisions

- **Existing shell remains the boundary.** Refine AppShell and its existing navigation, chooser, status, palette and layout collaborators. Keep styled shared primitives; do not fork their behavior or change either shared library. Visual overrides remain app-owned and scoped to authenticated shell surfaces where possible.

- **Desktop structure.** Retain the 15rem rail and approximately 3.25rem minimum-height status strip. Keep the chooser at the top, scrollable navigation in the middle, and theme, wordmark/version and sign-out at the bottom. These are minimums and proportions, not fixed-height clipping constraints.

- **Navigation hierarchy.** Preserve the existing destination model: Overview; Wallet; Network; Operations; global Fleet and More. Use sentence-case group labels, stronger spacing between groups than between rows, and consistent left alignment. Do not introduce decorative icons for every destination or invent unavailable destinations.

- **Navigation states.** Use compact, consistently padded desktop rows with a restrained radius. Current destinations receive a low-intensity amber surface, a narrow amber leading marker and stronger text. Hover uses a neutral surface lift without the current-location marker. Keyboard focus receives an independently visible outline. Current state remains expressed semantically, not merely through color.

- **Accent rule.** Amber identifies navigation selection and navigational links. Financial values retain monospace amber without button-shaped backgrounds. The primary money action uses a high-contrast neutral fill with inverse text; secondary actions use neutral outlined or ghost treatments. Warning states retain semantic warning color but also literal status text or a labelled count. Amber alone never communicates urgency, clickability or money.

- **Contrast ladder.** Current location, node identity and actionable labels have strongest contrast. Ordinary destinations and operational state use normal text contrast. Group labels, observation details and version information use quieter but accessible text. Dividers remain quieter than metadata. Do not make every metadata item a pill.

- **Status strip consolidation.** Keep facts on the leading side and a distinct control cluster on the trailing side. Facts retain access mode, connectivity, block height and observation freshness. Keep the existing compact-age presentation below the wide-screen clock threshold; expanded timestamps remain UTC. Stale and Never observed remain explicit. Fleet shows registry freshness; unrelated global screens must not show a remembered node’s status.

- **Action cluster.** Preserve the unresolved-operations control, Send and receive, display-unit choice and Go to. Group preferences and navigation utilities visually apart from the money action using spacing rather than additional bordered containers. Do not add a second unresolved badge to the facts region: the existing sidebar count and live-operation control have different sources and must not be silently equated.

- **Intrinsic sizing.** The desktop strip aims for one row at ordinary text size but wraps facts and whole control groups when necessary. It must never shrink labels into adjacent controls to preserve a nominal height. Preserve the existing grid-based desktop composition and flexible strip arrangement.

- **Phone chrome.** Retain one top header region containing the node chooser and existing global-action cluster. Replace the icon-only money trigger with visible “Send and receive” text. Allow this region to wrap naturally at narrow widths or enlarged text; do not add a permanent status row or a new toolbar. Sibling navigation remains in the content region, not a second sticky header.

- **Phone bottom navigation.** Retain the fixed, safe-area-aware bar and its existing capability-dependent destinations. Use a restrained selected background, amber marker and stronger label; inactive labels remain neutral. Preserve bottom content clearance and focused-control scroll clearance. No floating replacement navigation.

- **Phone redundancy.** Keep selected sibling links and bottom-tab context. On collection screens where the visible page title exactly repeats the selected sibling destination, retain the semantic heading but visually hide that duplicate on the phone layout. Keep associated page actions visible without an empty heading-sized gap. Apply this through the shared header integration, not a Channels-only selector. Detail, form and distinct task titles remain visible.

- **Spacing and density.** Use the existing spacing scale: small gaps within control groups, a larger gap between groups, consistent phone gutters, and shared desktop content/status-strip edges. Target roughly 36px desktop navigation rows and at least 44px touch targets below 768px. Heights expand with text. Keep money and machine identifiers monospace; ordinary navigation and metadata retain the existing interface typeface.

- **Palette presentation.** Restyle the existing CommandPalette as a quiet raised surface with a clear search row, restrained border and shadow, sentence-case group headings, and a bounded scrollable result list. Selected results use the shell’s selection treatment; disabled items retain readable reasons. Long labels wrap. Phone results retain touch-sized rows and viewport-safe margins. Preserve the existing Open form, Go to and Switch node groups and their ordering.

- **Palette behavior stays identical.** Desktop Go to retains the platform-appropriate shortcut hint. Control+K and Command+K continue to work across shell layouts. Preserve URL-backed opening, Back dismissal, repeated-shortcut protection, filtering, arrow/Enter selection, Escape dismissal and focus restoration. Palette form entries only open forms; they never authorize or submit transactions.

- **Node behavior stays identical.** Preserve chooser lazy loading, current-summary precedence, All nodes, capability-aware destination retention and confirmation locking. Closed selected-value ellipsis is allowed; the open chooser must expose complete node/network labels without relying on hover.

- **Responsive contract.** Preserve the shell switch at 64rem and collection switch at 48rem. Treat 30rem and 80rem as required QA checkpoints, not permission to invent shell transitions. The inspected implementation currently uses an 84rem aside threshold despite comments and QA documentation describing 80rem; retain runtime behavior in this shell change and explicitly test both ranges. Do not silently move the aside threshold.

- **Light mode and motion.** Provide equivalent hierarchy and contrast in both themes using app-level semantic roles. Apply restrained surface and selection transitions from the separately defined motion system; no animated navigation rearrangement, ambient pulsing or staggered page entrance. Reduced motion removes nonessential movement without delaying state changes.

## Testing Decisions

- Test the authenticated shell through real browser navigation and visible behavior, not component structure, class names or snapshots of styling internals.

- Extend existing prior art in `tests/browser/shell.spec.ts`: sibling-link scrolling and focus reveal, chooser keyboard selection, missing-node recovery, enlarged phone control separation, desktop preference containment, document overflow and overlay clearance. Reuse existing palette journeys and navigation-model tests instead of building a parallel harness.

- Use the shared-shell and palette rows in `docs/visual-qa.md`, including the shell as rendered over Lightning collections, operations, forms, Fleet, More, Bitcoin monitoring and watchtower destinations. Verify missing-node and historical-operation contexts without requiring authentication-screen redesign.

- Cover the documented viewport rows: 320, 375, 390, 768, 1024 and 1440px; transition neighbors 479/480/481, 767/768/769, 1023/1025 and 1279/1280/1281; and 844×390 landscape. Add 1343/1344/1345px coverage for the actual 84rem aside threshold.

- Exercise normal and 200% text-only sizing in dark and light modes. Include reduced motion and forced colors. Preserve the documented en-US/de-DE samples at 390 and 1440px for shell numbers and dates.

- Reuse synthetic API fixtures, fixed time, isolated storage and the external-network abort boundary. Test long node names, large valid unresolved counts, stale/never-observed status, read-only nodes, unavailable capabilities and confirmation-in-flight locking.

- Assert destination correctness, capability filtering, active-state semantics, chooser preservation/fallback, accessible names, theme/unit continuity, and no unintended operation submission.

- Test Go to by pointer and keyboard, both shortcuts, repeated shortcut presses, empty/filtered/no-result states, first/last result scrolling, Enter, Escape, browser Back and focus return.

- Add a regression showing the phone money trigger has visible text and that redundant collection headings do not consume a separate title row. Preserve an accessible heading and visible page actions.

- Measure document overflow at no more than 1px, complete control labels, ancestor clipping, control-center hit targets after real scrolling, and at least 44×44 targets below 768px. Inspect painted focus rings and keyboard clearance under fixed navigation and overlays.

- Run unsuppressed axe checks, including open chooser and palette states. Record manual truncation, focus and contrast inspection separately from automated geometry results.

- The implementation gate is `npm run verify`. Completing that gate does not replace the documented visual-QA matrix. Report PASS, FAIL, BLOCKED and NOT RUN honestly; this read-only spec pass did not execute implementation verification.

## Out of Scope

- Overview composition, widgets, balance content and collection data presentation.
- The list-and-inspector interaction pattern and inspector redesign.
- Loading, empty-state and error-system redesign; preserve existing states.
- Defining the shared token or motion systems. Consume the separate app-level tokens/motion specifications.
- Palette functionality upgrades, command ranking, new commands or new keyboard shortcuts.
- Money forms, authorization, confirmation behavior and operation lifecycle changes.
- Authentication-screen changes.
- Shared UI/token library changes, including changes affecting maschere.
- Changing the aside breakpoint or introducing new persistence, API contracts or navigation destinations.

## Further Notes

The phone redundancy fix must preserve the consolidation achieved in GURI-3282 (phone chrome consolidation; descriptive title supplied in this brief). Natural wrapping for accessibility is acceptable; a permanent third chrome row is not.

Avoid the authentication surfaces being changed by GURI-4301 (password-auth work; descriptive title supplied in this brief). Keep broad theme overrides from unintentionally redesigning those screens.

Repository inspection found no root `AGENTS.md`. The requested skills were loaded. The existing graph query could not run because its graph file was absent; source files and existing browser tests provided the implementation grounding. No repository files were modified.

The breakpoint discrepancy is material: current configuration has no named 30rem narrow-layout constant and uses 84rem for the aside, while the supplied brief and visual-QA document describe 30rem/80rem. Preserve actual runtime behavior here and flag documentation reconciliation to the coordinating implementation.

Seams: Existing authenticated AppShell browser seam, exercised through routed screens with synthetic API fixtures; reuse shell/palette Playwright journeys and navigation-model tests—no new production test seam.
</subagent>