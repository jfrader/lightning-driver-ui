# Overview & widgets

## Problem Statement

Node operators cannot quickly distinguish available funds, unresolved work, recent activity, and node health on the current overview. Balance labels, percentages, timestamps, and competing payment actions crowd the upper third, while a short payments table leaves unused space beside disproportionately long node and policy details. On phones, controls delay access to the first record.

The overview also lacks useful connections between operations and their resulting payments, channel liquidity, current network conditions, and fleet health. These connections must remain truthful: the API provides snapshots and current lifecycle states, not historical availability, timestamped state transitions, or a unified fleet activity stream.

## Solution

Reshape the overview into a compact operational workspace: identity and actions, liquidity, recent activity with a selected payment lifecycle, then network conditions and fleet health. Move extended node and policy facts into a closed disclosure.

Deliver all six scoped surfaces:

1. A node-scoped activity feed combining operations, payments, invoices, and transactions.
2. A liquidity widget combining balance composition with channel-level detail.
3. Fee and mempool snapshot cards with bounded, explicitly session-local sparklines.
4. A current-state fleet health widget without invented uptime or historical availability.
5. One overview entry point into the separately specified command palette.
6. A payment lifecycle visualization based on existing evidence and status semantics.

Use the shell specification’s warm-black and amber identity, monospace money, semantic status colors, light-mode parity, and restrained motion.

## User Stories

1. As a node operator, I want the selected node’s identity and operational status above its widgets, so that I know which node every local measurement concerns.
2. As a node operator, I want liquidity to be the first substantial overview section, so that I can assess funds without scanning competing metadata.
3. As a node operator, I want unresolved outcomes surfaced before ordinary activity, so that potentially unsafe retries do not disappear among completed records.
4. As a node operator, I want one primary payment entry point and subordinate receiving and secondary actions, so that money-moving controls do not compete.
5. As a desktop operator, I want activity and the selected payment lifecycle to share a row, so that I can inspect an outcome without losing its context.
6. As a desktop operator, I want network conditions and fleet health to share a lower row, so that secondary monitoring does not create a tall permanent sidebar.
7. As a phone operator, I want identity, compact actions, liquidity summary, attention, activity, lifecycle, network conditions, fleet health, and details to follow a predictable order, so that navigation and controls do not consume the screen before useful records.
8. As a phone operator, I want channel details and technical facts initially folded, so that summary information remains close to recent activity.
9. As a keyboard user, I want logical reading and focus order independent of viewport, so that responsive composition does not make the overview difficult to navigate.
10. As an operator using enlarged text, I want amounts and controls to wrap without clipping or overlap, so that increased readability does not hide functionality.

11. As a node operator, I want operations, payments, invoices, and transactions in one recent-activity list, so that I can understand related work without visiting four screens.
12. As a node operator, I want records with explicit shared identifiers grouped together, so that one action and its outcome do not appear to be independent transfers.
13. As a node operator, I want loading placeholders scoped to activity, so that other widgets remain usable while its sources load.
14. As a node operator, I want a genuine empty feed distinguished from unavailable sources, so that missing data does not look like inactivity.
15. As a node operator, I want successful sources retained when another source fails, so that a partial error does not erase useful records.
16. As a node operator, I want feed limits and truncated sources identified, so that I do not mistake a recent sample for a complete ledger.
17. As a pointer or keyboard user, I want activity hover and focus to reveal the same exact timestamp and full identifier, so that detail does not depend on a mouse.
18. As a phone operator, I want compact activity rows with readable status, amount, and time, so that I can inspect records without a wide table.
19. As a node operator, I want refresh age and stale-source warnings visible, so that polling does not masquerade as a real-time stream.
20. As a reduced-motion user, I want incoming activity to update without sliding rows or moving my focus, so that live updates remain comfortable.
21. As a light-mode user, I want activity statuses and selection to remain distinct, so that completed and unresolved work are equally legible in either theme.

22. As a node operator, I want on-chain and Lightning balances shown separately, so that ownership, spendability, and remote funds are not conflated.
23. As a node operator, I want channel capacity divided into local, remote, and unaccounted portions, so that the graphic does not falsely allocate every satoshi.
24. As a node operator, I want liquidity loading confined to its own section, so that unrelated monitoring remains available.
25. As a node operator, I want no channels, zero balances, and unreported balances distinguished, so that absence is not represented as zero.
26. As a node operator, I want balance and channel failures independently retryable, so that a channel-list failure does not hide reported aggregate balances.
27. As a pointer or keyboard user, I want a share segment’s label, exact amount, denominator, and percentage available on hover or focus, so that the bar is more than decoration.
28. As a phone operator, I want tappable legends and expandable channel rows, so that small bar segments are not my only interaction target.
29. As a node operator, I want remote balance explicitly separated from guaranteed receive capacity, so that I do not promise an incoming payment the node may not accept.
30. As a node operator, I want freshness shown separately for balances and channel observations, so that a fresh aggregate cannot imply fresh channel detail.
31. As a reduced-motion user, I want liquidity changes applied immediately without animated widths, so that the visualization respects my preference.
32. As a light-mode user, I want local, remote, and remainder segments distinguishable through labels and contrast, so that color alone is never necessary.

33. As a node operator, I want current economy, normal, and priority fee estimates with their units, so that I can compare present fee conditions.
34. As a node operator, I want mempool transaction count, virtual size, and memory usage attributed to their reporting node, so that network context has a clear source.
35. As a node operator, I want snapshot-card loading states distinct from trend collection, so that one valid observation is immediately useful.
36. As a node operator, I want unsupported metrics and unreported estimates identified instead of empty charts, so that unavailable measurements are understandable.
37. As a node operator, I want a failed refresh to preserve the last reading with its stale state, so that failure does not substitute a plausible zero.
38. As a pointer or keyboard user, I want each sampled point’s value and observation time available, so that a sparkline can be inspected precisely.
39. As a phone operator, I want snapshot values readable before optional trend detail, so that charts do not displace the information I need.
40. As a node operator, I want trends labeled “Since open” with their actual coverage, so that I do not mistake browser observations for historical backend data.
41. As a node operator, I want missing observation periods shown as gaps, so that disconnected or background time is not interpolated.
42. As a reduced-motion user, I want sparkline updates without drawing animations, so that polling does not create repeated motion.
43. As a light-mode user, I want fee and mempool values, lines, and selected samples to remain legible, so that theme choice does not affect monitoring.

44. As a fleet operator, I want current node status, chain sync, graph sync, and block height in a compact fleet widget, so that I can locate a node needing attention.
45. As a fleet operator, I want fleet loading isolated from the selected node’s widgets, so that a registry request does not block local work.
46. As a fleet operator, I want an empty registry distinguished from a failed registry request, so that I know whether configuration or connectivity needs attention.
47. As a fleet operator, I want stale fleet rows retained after a refresh failure, so that their last known state remains inspectable.
48. As a pointer or keyboard user, I want each node’s complete label and observation details available on hover or focus, so that compact rows do not conceal identity.
49. As a phone operator, I want fleet rows to stack without horizontal document scrolling, so that node selection remains usable on a narrow screen.
50. As a fleet operator, I want partial-page counts and unknown sync states labeled honestly, so that loaded nodes are not mistaken for the whole fleet.
51. As a fleet operator, I want current health without an invented uptime percentage, so that the interface does not claim unavailable history.
52. As a reduced-motion user, I want health changes to update without pulsing indicators or automatic row movement, so that monitoring remains stable.
53. As a light-mode user, I want health status conveyed by readable words and distinct symbols, so that warnings do not depend on a dark background.

54. As an operator, I want one compact “Search or run command” overview entry point, so that I can reach the separately specified palette without another money-action toolbar.
55. As a keyboard user, I want the entry point to advertise the platform-appropriate shortcut and return focus when dismissed, so that command access is predictable.
56. As a phone operator, I want a clearly labeled touch target for the palette, so that access does not depend on a keyboard.
57. As an operator, I want palette loading, empty-result, and error states to remain owned by the palette, so that the overview does not display competing or stale command state.
58. As a pointer or keyboard user, I want the palette trigger to have equivalent hover and focus treatment, so that its affordance is apparent without an unexplained icon.
59. As a reduced-motion or light-mode user, I want the palette trigger to follow the same motion and contrast rules as other overview controls, so that this entry point does not become an exception.

60. As a node operator, I want a payment’s current lifecycle beside its activity record, so that I can distinguish review, authorization, dispatch, checking, and final outcome.
61. As a node operator, I want lifecycle loading isolated to the selected record, so that selecting a payment does not blank the activity list.
62. As a node operator, I want an explicit unselected lifecycle state, so that an absent selection is not mistaken for missing payment data.
63. As a node operator, I want lifecycle retrieval failures to preserve the selected identity and provide retry, so that I do not lose context.
64. As a node operator, I want imported payments without a matching operation shown as node-reported payment records, so that the interface does not fabricate authorization or dispatch steps.
65. As a pointer or keyboard user, I want each lifecycle marker’s evidence and timestamp availability inspectable, so that a completed-looking step can be understood.
66. As a phone operator, I want lifecycle detail presented vertically after activity, so that stages remain readable without shrinking labels.
67. As a node operator, I want “Time not recorded” and “Not observed yet” distinguished, so that missing timestamps do not imply incomplete work.
68. As a node operator, I want unknown outcomes kept unresolved and free of automatic retry actions, so that I do not accidentally pay twice.
69. As a node operator, I want lifecycle freshness independent of the feed’s last refresh, so that a selected detail does not inherit misleading freshness.
70. As a reduced-motion user, I want lifecycle changes without traveling dots or animated progress, so that state remains readable without movement.
71. As a light-mode user, I want successful outcomes shown with positive semantics rather than a neutral gray square, so that completion is immediately recognizable.

## Implementation Decisions

### Overview composition

- Keep the selected-node overview node-scoped. Fleet health is the explicitly fleet-scoped exception.
- Replace the permanent Node/Policy rail with a closed “Node details and policy” disclosure after the operational widgets. Preserve its existing facts, policy restrictions, copy controls, and error handling.
- Use a compact identity/action band. The overview action group contains one primary “Pay invoice,” secondary “Receive,” and a secondary-actions menu for “New address,” “Send on-chain,” and “Open channel.” Reuse existing capability gating and shared blocking reasons. Coordinate with the shell spec to avoid rendering duplicate prominent payment controls.
- Place liquidity across the available content width. Its on-chain and Lightning summaries share a row when space permits; channel detail sits beneath them.
- Place activity and payment lifecycle in the next row, with approximately two-thirds of the available width assigned to activity. Use intrinsic heights and start alignment; do not stretch a single activity item to fill a tall panel.
- Place network-condition cards and fleet health in the following row. This distributes useful content across the page without making informational side content determine the page height.
- Preserve the existing layout mechanisms where applicable. Use flex rows and columns for new one-dimensional groupings, wrapping when content no longer fits.
- On phones, use this document order: identity and compact actions; liquidity summary; attention; activity; lifecycle; network conditions; fleet health; node/policy disclosure. Channel breakdown starts collapsed. When unresolved work exists, show its compact alert immediately below identity, before liquidity; retain detailed attention content beside the activity section rather than duplicating it.
- No minimum-height filler, decorative dashboard tiles, or automatic full-screen takeover. Ordinary populated fixtures must expose the first activity record substantially earlier than the existing control-heavy composition.
- Every widget owns its loading, empty, partial, stale, and error presentation. A failure in one widget must not replace the overview.

### Activity feed

- Evolve the recent-payments surface into a recent-activity widget rather than keeping two competing lists of the same payments. Reuse existing record links, amount formatting, state labels, and unresolved-operation semantics.
- Compose the selected node’s operations, payments, invoices, and on-chain transactions through their existing query factories. Do not fan out across every fleet node.
- Request a bounded first page of ten records per applicable source; show at most ten grouped entries initially. Put these limits in shared configuration. Keep source-specific “View all” destinations rather than building a new cross-resource pagination engine.
- Normalize source records into display entries with a stable node/source/record identity, literal event description, exact amount where available, record timestamp, current status, and canonical detail destination.
- Group an operation and its outcome only when explicit identifiers prove the relationship. Do not deduplicate by matching amount, destination, or approximate time. Do not merge unrelated incoming and outgoing records merely because a payment hash matches.
- Display operation creation, payment completion or creation, invoice payment or creation, and transaction occurrence using the corresponding supplied timestamp. The row’s wording must identify what that timestamp means. Current status updates modify the existing record; they do not manufacture transition-history events.
- Sort dated entries newest first with a stable identity tie-breaker. Put transactions lacking occurrence time in a clearly labeled undated group rather than assigning their fetch time.
- Keep unresolved work visible through the existing attention seam. A filtered “nonterminal” query is not a substitute for the general activity source.
- Refresh first pages through existing query scheduling: operation polling follows server policy; other eligible sources use the configured node-refresh cadence while visible. Do not add a separate interval per row.
- Preserve completed source results during partial loading or failure. Identify unavailable sources and provide scoped retry. Only show “No recent activity” once every applicable source has successfully returned empty.
- Represent `next_cursor`, source limits, and `truncated` as incomplete coverage. Do not claim the ten displayed entries are globally newest unless the source ordering contract proves that.
- Hover/focus reveals exact time and full identity; clicking opens canonical details or selects payment lifecycle as appropriate. No financial mutation is available directly from a feed row.
- Preserve keyboard focus and reading position during refresh. Offer a small “New activity” control when inserting above the current reading position would move content.

### Liquidity widget

- Extend the existing balance-group and channel-liquidity seams. Preserve exact integer money handling; convert only chart geometry to floating-point values.
- Keep confirmed/unconfirmed on-chain composition separate from local/remote Lightning composition. Spendable amounts are separate facts, not additional segments added to those totals.
- Lead with readable amounts and labels. Show percentages in the detail interaction rather than placing amounts, percentages, timestamps, and labels at equal visual prominence.
- Show up to five channel rows initially, ordered deterministically by channel state and identity, with an “All channels” destination. Do not imply that these sampled rows reconcile to the aggregate balance endpoint.
- A channel bar uses reported capacity as its denominator, with local, remote, and “In neither balance” portions. Reuse existing liquidity calculation and segment vocabulary.
- Missing required amounts suppress the composition graphic while retaining reported textual values. Zero is a valid amount. Zero total means no percentage calculation. Inconsistent balances exceeding capacity must produce an explicit inconsistency state rather than a silently normalized bar.
- Label remote amounts “Remote balance.” Never label them “Receive capacity” or add them to the operator’s spendable funds. Include the concise qualification “Receive capacity not reported” in channel detail.
- Make segment details available through pointer hover, keyboard-focusable legend controls, and touch selection. Details contain label, exact amount, percentage, and denominator. Tiny segments are not required touch targets.
- Reuse the same interaction contract for aggregate share bars and channel bars; do not create a separate overview-only chart family.
- Animate verified geometry changes briefly using shared motion tokens. Do not animate from fabricated zero values on initial load. Reduced motion applies changes immediately.
- Show aggregate and channel freshness independently. Partial channel pages must not become a fleet or node-wide liquidity total.

### Fee and mempool cards

- **Decision: current snapshot cards with a small, in-memory rolling sample cache.** This satisfies the requested sparklines without backend work, persistence, or a claim of historical coverage.
- Fee content shows economy, normal, and priority rates in sat/vB, retaining nullable estimates and reported target blocks. The default compact trend is the normal rate; selecting another fee tier changes the inspected series.
- Mempool content shows transactions, virtual size, and memory usage from the existing Bitcoin monitoring response. Its default trend is transaction count; other metrics remain available in detail with their correct units.
- Do not assume a Lightning node exposes Bitcoin mempool data. If the selected node cannot provide it, show “Mempool unavailable on this node” and a route to eligible Bitcoin nodes. Do not silently borrow another node’s data or auto-select a backend.
- Reuse query keys and the existing node-refresh cadence. Enable polling only while the relevant surface is visible; do not introduce a separate sampling service.
- Keep at most sixty observations per node, metric, and verified identity binding in app-memory. The buffer survives ordinary route navigation but resets on reload, session termination, or identity-binding change. Retain no payment identifiers or credentials in it.
- Append only genuinely new, valid observations. Deduplicate repeated source timestamps. Failed requests, stale payloads, null metrics, and repeated snapshots do not create new trend points.
- Label the trend “Since open”; expose its actual first and last observation times. Once the buffer rolls over, state the retained window, such as “Last 30 minutes · since open,” rather than implying the full session is retained.
- With zero observations, show the relevant loading, unavailable, or error state. With one observation, show the value and “Collecting trend”; do not draw a fake line.
- Use actual elapsed time on the horizontal axis. Break lines across missed observation intervals and background/offline gaps. Do not interpolate or backfill.
- Provide selected-point values and observation times through hover, keyboard, and tap. Exact values remain available outside the graphic.
- Do not show a forecast, historical daily percentage, congestion score, or estimated payment fee derived from these cards.

### Fleet health

- **Decision: current-state health only.** Omit availability history, uptime percentages, and client-generated health strips. Sparse browser observations cannot establish downtime or continuous availability.
- Reuse fleet queries and node summaries rather than requesting detailed info for every node.
- Show up to five nodes with their label, literal status, chain sync, graph sync, block height, and observation freshness. Include a route to the existing fleet screen.
- Preserve the API distinctions between connecting, online, offline, authentication error, configuration error, unsupported backend, and identity mismatch. “Online” alone does not imply payment readiness.
- Preserve nullable sync values as “Not reported”; specifically, absent graph sync is not assumed true.
- Use stable row ordering during polling. Summarize exceptional states without continually moving focused or hovered nodes.
- Counts refer only to loaded nodes unless the complete collection is known. A cursor or truncation indicator requires partial-coverage wording; never report “All nodes healthy” from a first-page sample.
- Link each row to that node’s canonical overview. Hover/focus shows full identity and exact observation/check times, without exposing connection secrets.

### Command palette entry point

- Integrate one labeled trigger using the palette’s existing open action and focus-return behavior.
- Show the platform-appropriate shortcut where space permits; maintain a labeled touch target on phones.
- Pass current-node context through the separately specified palette interface. Do not maintain a second command registry or duplicate palette loading, empty, or error state inside the overview.
- This integration remains usable while overview data widgets load or fail.

### Payment lifecycle

- Reuse the existing operation-step projection and operation/payment labels. The diagram represents evidence in the current record, not a timestamped event history.
- For payment operations, use the conceptual progression: **Review created → Authorization when required → Sent to node → Node outcome**. Present latest stage and latest reconciliation as current evidence attached to that progression, not as invented sequential events.
- Map current operation semantics explicitly:
  - `awaiting_confirmation` and `not_dispatched`: review exists; dispatch is unobserved.
  - `dispatching`: sending is in progress; do not mark dispatch complete without supporting stage evidence.
  - `submitted`: the request reached the node.
  - `pending` with `reconciling`: outcome remains unresolved while checking.
  - `unknown`: outcome unknown, not failed; preserve the existing warning against retrying.
  - `succeeded` with payment settlement evidence: successful final outcome.
  - `failed`: definite failure, using the existing error details.
  - `expired`: review expired; it is not a failed payment.
- Authorization follows `not_required`, `required`, `authorized`, and `consumed`. Omit an unnecessary authorization step rather than depicting an authorization the user never performed.
- Preserve kind-specific stage semantics. `broadcast` is not chain confirmation; channel-active and channel-closed stages do not become payment settlement stages.
- Use only recorded timestamps. `created_at` describes creation; `updated_at` describes the latest update; `last_reconciled_at` describes checking. Never assign `updated_at` as an invented timestamp to each preceding step or calculate stage durations.
- For payment records lacking a proven operation relationship, show only the node-reported pending, succeeded, failed, or unknown state, creation time, and completion time when supplied. Do not manufacture review, authorization, or dispatch steps.
- Use an addressable, typed selection through the existing router conventions. Record type and identity must survive refresh and Back; hover and tooltip state remain local.
- Initial state prompts selection without fetching an arbitrary payment detail. Selecting a payment expands its lifecycle; selecting a nonpayment activity item opens its existing destination.
- Markers expose evidence through hover/focus and inline touch detail. Use a vertical presentation on phones.
- Success uses the shared positive semantic treatment, failure the danger treatment, and unknown the warning treatment. No traveling progress dot, fake percentage, countdown, or automatic retry.

### Charts, freshness, and visual semantics

- Coordinate with the performance spec: use a lightweight SVG renderer for the simple share bars and sparklines, preserving the existing ShareBar interface and shared geometry helpers. Do not add another eager Recharts entry point or keep parallel SVG and Recharts share-bar implementations.
- The current ShareBarChart is already a lazy, nonanimated Recharts stacked bar without tooltip, legend, or visible axes. Its replacement must preserve reserved geometry, accessible summaries, exact external amounts, and channel-list consumers.
- Keep chart marks presentational; use shared UI primitives for interactive legends, tooltips, and point inspection rather than implementing a bespoke chart accessibility framework.
- Apply the shell spec’s accent-disambiguation rule unchanged: amber action/selection styling must not be the only signal for pending or warning states. Status always includes explicit words and an appropriate symbol; charts use the shared data-series tokens.
- Use semantic theme and motion tokens, not widget-specific color literals. Light mode receives the same information hierarchy and contrast checks as dark mode.
- Render missing values as quiet, upright “Not reported.” Do not use italics, em dashes that resemble zeros, or loading placeholders after a request has completed.
- Distinguish source observation time from browser retrieval time. Where only retrieval time exists, label it “Checked,” not “Observed.”
- Preserve last-known content after refresh failure, marked stale with a scoped retry. A successful HTTP response containing stale data is still stale.
- Motion explains selection and changed values, not background activity. Disable interpolation and nonessential movement under reduced motion; avoid repeated entrance animations and continuous status pulses.

## Testing Decisions

- Test external behavior at the overview route with synthetic API responses. Assert readable content, links, selection, retry behavior, source attribution, freshness, and keyboard/touch access—not component internals, generated SVG paths, or pixel snapshots.
- Use the existing `node-queries.test.ts` bounded-page and cache-key tests as prior art. Extend coverage for compact feed queries, node isolation, identity changes, and query reuse.
- Use focused Vitest tests for data-shaping rules:
  - Feed normalization, deterministic ordering, undated records, explicit-identifier grouping, distinct incoming/outgoing records, partial failures, and truncation propagation.
  - Exact liquidity composition, zero totals, null measurements, unaccounted capacity, and balances exceeding reported capacity.
  - Rolling-cache deduplication, identity isolation, limits, timestamp ordering, gaps, stale/null exclusion, and reset behavior using controlled clocks.
  - Fleet loaded-scope counts and nullable sync interpretation.
  - Existing operation-step semantics and payment-only fallback, including unknown outcomes, missing authorization timestamps, and no fabricated transition durations.
- Add route-level browser coverage for every widget’s populated, loading, empty, error, partial, and stale state. Unsupported capability is distinct from an empty collection.
- Activity behavior must prove that one failed source does not hide successful sources, linked records do not double-count a transfer, undated transactions remain inspectable, and refresh does not steal focus.
- Liquidity behavior must prove that hover, focus, and tap expose equivalent values; remote balance is never named receive capacity; missing data is not charted as zero.
- Network cards must prove that one sample does not produce a fake trend, repeated observations do not extend coverage, background gaps remain visible, and a Lightning-only node does not silently consume another node’s mempool.
- Fleet behavior must prove literal error statuses, stale observations, partial-page wording, unknown graph sync, and correct node navigation.
- Palette integration must prove opening from the overview, keyboard and touch reachability, and focus return. Palette internals retain their separate tests.
- Lifecycle behavior must prove selection persistence through reload/Back, operation-linked and payment-only presentations, every payment outcome, missing timestamps, and absence of automatic financial retries.
- Extend the Lightning overview row in `docs/visual-qa.md` with all six surfaces, share-detail interactions, selected lifecycle, partial feed sources, truncated collections, one-sample and gapped trends, unsupported mempool, stale fleet, and expanded disclosures.
- Reuse `tests/browser/synthetic-api.ts` and monitoring fixtures, fixed clocks, network isolation, and isolated Chromium contexts. Cover the documented viewport transitions, short landscape, 200% text, en-US/de-DE, dark/light themes, reduced motion, and forced colors.
- Check document overflow, visible focus, chart-detail reachability, minimum phone hit targets, and complete long labels and amounts. Confirm success does not render as the previous neutral gray square.
- Implementation acceptance requires `npm run verify` plus the documented visual-QA protocol. Automated geometry and axe passes do not replace manual painted-focus, clipping, or state inspection.

## Out of Scope

- Backend sampling, historical-series endpoints, event streaming, or timestamped transition-history endpoints.
- A unified fleet activity backend or client-side fan-out over every node’s financial history.
- Historical Lightning uptime, availability percentages, forecasts, or inferred downtime.
- Guaranteed receive-capacity calculations, automatic rebalancing, and new payment execution behavior.
- Command-palette internals, search ranking, and command registration.
- Shell chrome, global navigation, and shell-wide theme redesign.
- A general-purpose charting framework or unrelated monitoring-screen redesign.

## Further Notes

- A composed activity feed is a bounded view of independently fetched node-scoped collections, not an atomic ledger or unified fleet feed. Explicitly retain source limits, cursor availability, and `truncated` caveats.
- Aggregate balances and sampled channel rows can describe different observation times and coverage. Do not force a reconciliation or imply completeness.
- Mempool data belongs to Bitcoin monitoring in the current contract. Availability must follow the actual reporting node and capability, not an assumption that every Lightning backend exposes it.
- Coordinate the shared chart-renderer change with the performance spec and the status/action styling with the shell spec. Avoid parallel implementations of those shared decisions.
- Format amounts, percentages, dates, and relative times through existing money helpers and `Intl`. Verify de-DE decimal/grouping separators and long amounts in widget headings, legends, tooltips, and phone rows. Wrap label/value groups without clipping significant digits or separating units ambiguously.
- This is a read-only implementation specification. No files were changed and verification was not run.

Seams: Existing overview route and synthetic HTTP fixtures; existing node-query factories, money/ratio and channel-liquidity helpers, operation-step projection, and shared ShareBar; widget-level activity, liquidity, network conditions, fleet health, palette-entry integration, and payment lifecycle boundaries, each owning its applicable loading/empty/error states.
</subagent>