# List + inspector pattern & flow screens

## Problem Statement

Node operators cannot reliably scan records, connect a selected record to its details, or distinguish the important decision from supporting metadata.

Channels expose the problem most clearly: weak identity, truncated peers, crowded liquidity figures, repeated capacity values, and no persistent selected-row treatment. Filters and legends consume disproportionate space, especially on phones. Inspectors repeat labels instead of establishing a useful hierarchy.

Review screens fragment fee meaning across several labels and surround a small payment with excessive policy detail. Other forms, operation details, watchtower views, settings, and Bitcoin monitoring need the same disciplined hierarchy without changing their financial or operational semantics.

## Solution

Apply one shared list-and-inspector pattern to channels, invoices, payments, on-chain transactions, and peers. Put identity first, give selection a persistent visual connection, and organize inspectors around the record’s summary, useful details, and technical data.

Reshape existing flow surfaces around the operator’s next decision. Preserve review-before-confirmation, immutable reviewed values, capability restrictions, operation outcomes, and existing routing.

Use Linear’s density, hierarchy, and restrained interaction motion with the product’s own warm-black and amber identity, monospace money, and equally complete light-mode treatment. On phones, use compact record cards and sheet inspectors rather than details below a long list.

## User Stories

1. As a node operator, I want each row to begin with a recognizable record identity, so that I can distinguish similar records without opening each one.
2. As a node operator, I want unavailable names to fall back to honest identifiers, so that the interface does not invent peer or payment identities.
3. As a node operator, I want the selected row to remain visibly selected, so that I can connect the inspector to its source.
4. As a keyboard user, I want selection and keyboard focus to look different, so that I know both what is open and where my next action will occur.
5. As a node operator, I want the inspector header to repeat the selected record’s identity and state, so that I can verify what I am inspecting.
6. As a node operator, I want essential amounts and operational facts before technical fields, so that I can understand a record quickly.
7. As a node operator, I want full identifiers and exact copy actions in details, so that shortened list values do not prevent verification.
8. As a node operator, I want filters and explanatory legends to occupy a compact area, so that records remain the main content.
9. As a node operator, I want active filters to remain visible when optional controls are collapsed, so that I understand why records are absent.
10. As a node operator, I want empty, filtered-empty, loading, error, and stale states to remain distinct, so that I know whether to change a filter, retry, or wait.
11. As a node operator, I want expired cursors and truncated snapshots explained accurately, so that I do not mistake a partial list for complete history.
12. As a node operator, I want selection, filtering, sorting, and pagination to retain their URL behavior, so that links, reload, and browser navigation remain dependable.
13. As a node operator, I want an absent selected record described as absent from the loaded page, so that the interface does not falsely claim it was deleted.
14. As a channel operator, I want peer identity and channel identity grouped together, so that repeated capacities do not dominate my scan.
15. As a channel operator, I want readable local and remote amounts beside their liquidity representation, so that I do not have to infer balances from bar lengths.
16. As a channel operator, I want missing balances and unaccounted capacity represented honestly, so that an incomplete observation does not resemble zero liquidity.
17. As a channel operator, I want active, opening, inactive, and closing states clearly differentiated, so that state markers cannot be mistaken for chart legends.
18. As an invoice operator, I want descriptions to identify invoices in lists and remain complete in details, so that useful context survives truncation.
19. As a payment operator, I want identity, outcome, amount, fee, and time arranged consistently, so that I can scan payments without decoding each row.
20. As an on-chain operator, I want transaction direction, confirmation state, amount, and identity clearly associated, so that I can distinguish otherwise similar transfers.
21. As a peer operator, I want connection state and address near the peer identity, so that I can inspect connectivity without unnecessary navigation.
22. As a phone user, I want compact cards with the same information priority as desktop rows, so that I can scan records without horizontal table navigation.
23. As a phone user, I want fewer repeated page labels and full-width filter controls, so that the first record appears without excessive setup space.
24. As a phone user, I want selected records to open in an accessible sheet, so that I do not lose my place in the list.
25. As a phone user, I want closing an inspector to restore my record and scroll position, so that I can continue scanning.
26. As a payer, I want payment amount, maximum routing fee, and maximum total presented together, so that I understand the commitment before confirming.
27. As a payer, I want recipient identity readable and fully inspectable without dominating the review, so that I can check the destination alongside the amount.
28. As a payer, I want relevant policy restrictions separated from exhaustive limits, so that exceptional numeric ranges do not obscure my payment.
29. As an operator reviewing an action, I want one clear location cue and an explicit return destination, so that Operations and the originating resource do not look like competing locations.
30. As an operator reviewing an action, I want expiration, blocked confirmation, submission, and uncertain outcomes clearly distinguished, so that I do not accidentally repeat an action.
31. As a recipient, I want invoice creation and address generation to lead to clear, copyable results, so that I can share the correct payment request.
32. As a recipient, I want “created” distinguished from “paid,” so that generating an invoice does not imply funds have arrived.
33. As a channel operator, I want channel opening fields and review grouped around peer, funding, and fees, so that I can verify the intended commitment.
34. As a channel operator, I want channel closing to identify the channel and expose the selected close method and consequences, so that destructive choices are deliberate.
35. As an on-chain sender, I want destination, amount, fee rate, and reviewed fee information grouped together, so that I can verify a transfer without confusing estimates with limits.
36. As a peer operator, I want connection and disconnection flows to use the same review hierarchy, so that secondary operations remain predictable.
37. As an operator investigating an operation, I want outcome and usable results before implementation metadata, so that I can understand what happened.
38. As an operator investigating an operation, I want recorded and unrecorded timeline timings clearly distinguished, so that the interface does not imply evidence it lacks.
39. As an operator investigating a payment, I want the immutable review and node payment record kept distinct, so that authorization and observed outcome are not conflated.
40. As a watchtower operator, I want backup counts, tower state, and session details organized by task, so that I can inspect protection without reading an undifferentiated field list.
41. As a watchtower server operator, I want serving state, identity, listeners, and URIs clearly separated, so that I can verify the exposed service.
42. As a settings user, I want theme and amount-unit preferences grouped consistently, so that I can change presentation without navigating account-management detail.
43. As a Bitcoin operator, I want synchronization and warnings before secondary node facts, so that I can assess the node’s condition immediately.
44. As a Bitcoin operator, I want unavailable Lightning destinations to remain unavailable, so that monitoring does not imply unsupported capabilities.
45. As a phone user completing a flow, I want fields, review details, and actions reachable with the keyboard open, so that I can complete the task without obscured controls.
46. As a light-mode user, I want the same hierarchy, selection clarity, and state distinctions as dark mode, so that theme choice does not reduce usability.
47. As a reduced-motion user, I want changes communicated without sliding or animated layout movement, so that I can retain context comfortably.
48. As a user with enlarged text or locale-formatted amounts, I want complete values and reachable controls, so that readability settings do not compromise financial verification.

## Implementation Decisions

### Shared list and inspector

- Extend the existing PagedList, ResourceList, ListPager, and InspectorLayout composition. This is one shared behavior and presentation seam applied to five resource types, not five independent redesigns.
- Add a shared selected-record contract derived from the existing URL selection. Desktop rows and phone cards consume the same identity comparison. Do not mirror selection into local state.
- Use a persistent, low-intensity selected background plus an inset leading accent edge. Repeat the selected identity in the inspector header. Selection remains visible without hover; keyboard focus has a separate visible outline. Expose current-record state through appropriate link semantics without turning ordinary tables into an invented grid interaction model.
- Preserve ordinary link behavior, including modified clicks. Row interaction must not intercept copy controls or secondary links.
- Use identity first, state second, primary numeric fact next, and time or secondary metadata last. Numeric columns remain right-aligned and money uses the existing monospace formatting.
- Resource-specific identity:
  - **Channels:** group peer identifier and channel identifier in one identity area. Do not invent aliases: the current Lightning peer representation does not report them. Remove capacity as a competing standalone scan column; retain it in detail and compact supporting context where necessary.
  - **Invoices:** lead with the available description and a disambiguating identifier; use an explicit invoice identifier fallback.
  - **Payments:** use reported identity/context with a payment-hash fallback. Do not infer a recipient name.
  - **On-chain:** combine transaction identity with direction; retain confirmation state, amount, fee, and time in their proper hierarchy.
  - **Peers:** lead with peer identity, followed by address and connection state; do not fabricate latency or channel counts.
- Give channel local and remote values readable text size and explicit labels. The balance bar supports the values rather than replacing them. Unknown balances and unaccounted capacity retain their existing semantics.
- Reduce the toolbar to a wrapping control row. On desktop, the state filter and compact liquidity key share the available band; explanatory detail moves into a labelled disclosure. On phone, the filter fills the available width and the legend becomes a collapsed disclosure. Active filter values remain visible.
- Preserve existing server ordering and snapshot-local sorting semantics. Do not add unsupported filters or imply global sorting.

### Inspector hierarchy and responsive behavior

- Establish three levels:
  1. Identity, state, and close control.
  2. Decision-useful values and domain details.
  3. Collapsed technical identifiers and backend metadata.
- Headers may wrap; they must not collapse into indistinguishable truncated titles. Full identity remains available through labelled, wrapping, copyable fields.
- Keep channel balances and spendable amount prominent. Keep complete invoice descriptions, transaction outputs, and relevant peer connection details available without omitting data.
- Separate destructive actions from ordinary record facts. Retain capability gates and existing action eligibility.
- Preserve the desktop beside-list inspector at the existing wide-layout threshold and stacked behavior at intermediate widths. Below the existing table-to-card threshold, replace the current below-list inspector with a sheet.
- Reuse the existing overlay primitives and focus-management approach rather than creating a second modal engine. Read-only inspector dismissal must not inherit operation-review discard requirements.
- Opening, closing, browser Back, direct links, and reload must agree with URL selection. On close, restore the invoker and scroll position when it still exists; otherwise focus a stable list heading or control.
- On phones, retain shell navigation unchanged. Remove only redundant content-level title repetition where the active navigation already supplies visible context; preserve an accessible page heading and clear action labels. Do not redesign bottom navigation or sibling tabs in this scope.
- Phone cards use identity/state, primary values, then secondary context. Use neutral identity links with clear interaction treatment so amber links do not visually merge with amber liquidity bars.

### Status and missing-value grammar

- Pair every state with literal text and a consistent compact marker. Use existing semantic tones: positive for active/connected/succeeded where accurate, informational blue for opening, warning for pending or attention, danger for failure, and neutral for inactive or unavailable states.
- Do not merge domain meanings into a generic “active” vocabulary. A created invoice is not a settled payment; an unknown operation is not a failed operation.
- Reserve liquidity swatches for the liquidity key and chart. Status markers must have a distinguishable shape or container.
- Replace italic missing-value treatment in scoped surfaces with quiet upright text such as “Not reported” or “Time not recorded.” Never substitute zero for missing data.
- Apply these rules consistently to list rows, inspectors, review summaries, timelines, and monitoring surfaces without redesigning the global status widget family.

### Forms and review/confirmation

- Reuse FlowFrame, the existing review route/frame, and OperationSheet. Preserve Drawer on desktop and BottomSheet on phone for operation flows.
- Keep the operation surface stable during resize so typed values are not lost. Preserve focus containment, explicit discard, and busy-state dismissal restrictions.
- Present one review title, the “Not sent” or expired state, and expiry together. Use a single contextual location cue: the review is an operation; the resource link is an explicit destination such as “Back to payments,” not a competing breadcrumb. Do not alter shell active-navigation rules.
- Replace fragmented payment fee presentation with one aligned ledger:
  - Payment amount.
  - Maximum routing fee, with its percentage as subordinate supporting information.
  - Maximum total.
- Remove redundant “Hard cap” and “at most” fragments where the label already establishes the maximum. Preserve exact values from the immutable review. Missing inputs remain missing rather than producing a misleading total.
- Replace the always-expanded policy rail with a compact “Policy limits” disclosure. Blocking restrictions and actionable policy failures remain visible next to confirmation. Inside the disclosure, use one alignment rule: labels left, scalar values right, and long ranges on a full-width following line. Never alternate alignment based on accidental wrapping.
- Show recipient identity in a compact labelled block with exact copy and access to the complete value before confirmation. Full identifiers wrap at ordinary body scale, not hero scale.
- Keep financial amounts, recipient, source node, operation-specific consequences, and blockers outside technical disclosures. Digests, revisions, and backend metadata remain secondary.
- Review creation must still not dispatch. Confirmation, authorization requirements, expiration checks, idempotency behavior, and uncertain-submission handling remain unchanged.

### Remaining screens

- **Receive:** distinguish invoice creation from on-chain address generation. Group existing inputs by the requested result. After success, prioritize the existing QR/result surface and exact copy controls; put operation metadata below it. Preserve invoice expiry and distinguish creation from payment.
- **Open channel:** group peer identity, funding amount, visibility, and available fee choices. Review repeats the selected values; no new backend options are introduced.
- **Close channel:** show channel identity, current state, and relevant balances before close choices. Keep any existing force-close choice explicit and visually separated. Preserve missing-channel and non-closable states rather than rendering an apparently usable form.
- **Send on-chain:** order destination, amount, and fee selection. Keep missing, stale, and out-of-bounds estimates explicit. Distinguish fee rates, estimates, and immutable reviewed commitments; do not invent an exact total when the server does not provide one.
- **Peer flows:** apply the same form/review composition to connect and disconnect without changing their behavior.
- **Operation detail:** prioritize outcome, result/receipt, timeline, immutable reviewed action, then technical detail. Keep the node payment record separately labelled. Preserve historical/unconfigured-node views and avoid presenting an automatic repeat action for an unknown outcome.
- **Timeline:** retain the existing operation-step derivation. Recorded times remain recorded times; authorization or dispatch steps without timestamps remain untimed. Do not synthesize durations or imply progress from elapsed time.
- **Watchtower client:** put accepted, pending, and ineligible backup counts together with their “Since startup” scope. Follow with towers, then policy details and freshness. Tower inspectors reuse the shared selection pattern; session groups retain explicit truncation and missing-session messages.
- **Watchtower server:** lead with serving availability, then identity, listeners, URIs, and freshness. Preserve unavailable-capability behavior.
- **Settings:** treat the existing More page as the current settings surface; do not introduce a new route. Group theme and amount-unit preferences and retain version information. Account/session/authentication components remain intact and untouched.
- **Bitcoin overview:** lead with synchronization and actionable warnings, including network mismatch and stale observations. Follow with network, mempool, and storage; keep node details secondary. Preserve reported scope, capability-aware destinations, peer pagination, and exact existing formatting.

### What stays identical

- API contracts, operation lifecycle, financial arithmetic, capability enforcement, authorization, query behavior, and wire identifiers.
- Existing route identities and addressable list state.
- Shared locale/unit formatting and exact clipboard values.
- Underlying loading/error machinery and library primitives.
- Domain-specific distinctions between observation, review, dispatch, result, and settlement.
- Light and dark information architecture. Consume existing semantic theme and motion facilities; do not create screen-specific token systems.
- Motion communicates selection or surface changes only. Avoid per-row entrance choreography; reduced motion removes spatial transitions without delaying interaction.

## Testing Decisions

- Test external behavior through the existing browser journeys. Do not assert component structure, styling class names, or screenshot pixel equality.
- Extend the existing resource-list, channel/operation, filtering, sorting, list-freshness, operation-sheet, all-kind-sheet, drawer-stability, form, copy-target, layout, and monitoring tests. The existing resource-list suite already exercises responsive rows/tables, both themes, and exact invoice copying.
- Parameterize the shared list-and-inspector journey across all five resources:
  - Open by pointer and keyboard.
  - Verify exactly the matching record has the selected treatment and accessible current-record indication.
  - Change selection without losing filters or sort.
  - Dismiss, use Back, reload a direct selection URL, and verify focus/scroll restoration.
  - Exercise selected-record-absent, pagination reset, cursor expiry, and truncation.
  - Check phone sheet containment and desktop nonmodal inspector behavior.
- Use the applicable `docs/visual-qa.md` matrix rows:
  - **Payments:** populated, inspector, absent selection, empty, loading, error, next/first page, expired cursor, truncated snapshot, longest valid amounts.
  - **Invoices:** the same states, long description, expanded technical details, complete invoice/hash.
  - **On-chain:** the same states, all outputs, long addresses and fees.
  - **Peers:** the same states, long address, connected/disconnected.
  - **Channels:** the same states, opening/active/closing, absent balances and unaccounted capacity.
  - **Operations:** awaiting confirmation, pending, unknown, failed, succeeded, historical/unconfigured node, result/copy controls, immutable review, node payment record, and every form kind’s enlarged-text confirmation.
  - **Forms:** initial, filled, invalid, policy loading/error, disabled/read-only capability, review, submitting, feedback, decode error, and missing/stale/out-of-bounds fee estimates.
  - **Bitcoin monitoring:** populated, loading, empty/error, warnings, mismatch, IBD, long inspector, pagination/expiry, and unavailable Lightning destinations.
  - **Watchtower:** populated, loading, empty/error, unavailable capability, tower inspector, and session truncation.
- Add scoped More/settings coverage for theme and unit choices, persistence, keyboard operation, and enlarged text. Do not claim auth coverage from this work.
- Verify that payment review shows exact maximum fee and total without contradictory wording, exposes complete destination data, and dispatches nothing until explicit confirmation. Test blocked and expired confirmation as well as submission uncertainty.
- Verify that receive results copy exact payloads, unknown operation status never becomes success, and untimed timeline events never acquire fabricated timestamps.
- Use isolated Chromium contexts with the existing synthetic API and monitoring fixtures, fixed clock, UTC, isolated storage, and external-network abort boundary. Never use live nodes or credentials.
- Follow all applicable inventory viewport and transition-neighbor checks, including short landscape, normal text, and 200% text-only sizing. Test en-US and de-DE at 390 and 1440 widths, both themes, and reduced motion.
- Require document overflow of at most one pixel, visible painted focus, reachable controls after real scrolling, and at least 44×44 phone targets. Audit overlays with axe and inspect forced-color output according to the documented protocol.
- Manually inspect selected-row connection, full inspector identity, truncation intent, legend/status differentiation, first-record density, and fee comprehension. Automated geometry alone cannot establish these outcomes.
- Run `npm run verify` for implementation completion. Record manual matrix results separately as PASS, FAIL, BLOCKED, or NOT RUN; passing the command does not complete visual QA.

## Out of Scope

- Sign-in, enrollment, authentication methods, session management, and auth-feature treatment until **GURI-4301 (password authentication)** lands. Existing auth-owned sections embedded in More remain untouched.
- Shell chrome, global navigation architecture, node chooser, command palette, and bottom-navigation redesign.
- Replacement of the loading system.
- Shared-library widget development, dependency upgrades, or changes to `@jfrader/ui`.
- New theme tokens, typography infrastructure, or motion-system implementation.
- Backend changes, new API fields, invented aliases, new transaction semantics, or changes to financial and authorization policy.
- New settings capabilities, watchtower administration actions, or unsupported Bitcoin/Lightning destinations.

## Further Notes

- Monetary values must survive en-US and de-DE formatting without digit-by-digit wrapping. Keep each formatted amount and its unit coherent; wrap surrounding metadata or use the existing labelled table scroller rather than widening the document. Phone cards may place complete amounts on separate lines.
- Phone inspector means a sheet, not a panel appended below the list. This is an intentional behavior change from the current InspectorLayout and needs shared regression coverage.
- This specification was grounded in the current components, review composition, timeline, monitoring pages, browser tests, and visual-QA inventory. No implementation files were changed and verification was not run for this read-only specification.

Seams: One shared list + inspector seam applied to channels/invoices/payments/onchain/peers; existing FlowFrame + review route/frame + OperationSheet for forms and confirmation; existing operation-detail/timeline, monitoring, and More route journeys for the remaining screens.
</subagent>