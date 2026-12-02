# Command palette surface: search, router and keyboard seams

Resolution of the research ticket "Command palette surface: search, router and keyboard seams".
Read-only inspection of the `lightning-driver-ui` repository.

## Verdict

FEASIBLE — already implemented. A ⌘K palette (`NavPalette`) exists with a shared navigation/form registry,
Ctrl/⌘K registration, URL/history integration, capability gating, and a reusable `@jfrader/ui` CommandPalette
component. The ticket repurposes from "build a palette" to "upgrade and restyle the existing one".

## Route inventory

Node routes under `N = /nodes/$nodeId`:

| Path | Screen |
| --- | --- |
| `/login` (+ `?enroll=1`), `/enroll` (redirect) | Login/enroll |
| `/` | NodeChooserPage (redirects to remembered node) |
| `/fleet` | FleetPage |
| `/more` | MorePage |
| `N` | NodeOverviewPage: Lightning overview or lazy BitcoinOverview |
| `N/payments`, `N/payments/new`, `N/payments/review/$operationId` | Payments list / PayInvoice / review |
| `N/invoices`, `N/invoices/new`, `N/invoices/review/$operationId` | Invoices / ReceiveInvoice / review |
| `N/onchain`, `N/onchain/receive`, `N/onchain/send`, `N/onchain/review/$operationId` | Transactions / address / send / review |
| `N/channels`, `N/channels/new`, `N/channels/$channelId/close`, `N/channels/review/$operationId` | Channels / open / close / review |
| `N/peers`, `N/peers/new`, `N/peers/review/$operationId` | Peers / connect / review |
| `N/watchtower`, `N/watchtower/server` | Watchtower client / server |
| `N/operations`, `N/operations/$operationId` | Operations / detail |

Inspectors are URL search state (`selected`), not paths. Sources: src/app/router.tsx, src/app/lazy-screens.ts.

## What search.ts actually is

URL search-parameter VALIDATION (booleans `1`/`'1'`, money overlay state send/receive/action/operation/confirmation,
validators for UUIDs, pubkeys, decimals, resource IDs, cursors, enums; pagination/sorting helpers). Palette URL state
is validated on the authenticated route as `palette?: 1`. Not text search, not keyboard handling.

## Existing shortcuts

- **Ctrl+K / ⌘K**: opens palette app-wide through the authenticated shell (use-palette.ts). Rejects Alt/Shift + repeats; opens, not toggles.
- Palette: Escape dismisses, Enter selects, Floating UI list navigation, Home/End first/last.
- Money menu: ArrowUp/Down/Home/End among enabled actions.
- Operation sheet: explicit Tab/Shift+Tab containment.
- No Send-specific shortcut exists; the Ctrl/⌘K hint belongs to the "Go to" button.
- The global handler does NOT currently check editable targets, composition, `defaultPrevented`, or modal ownership.

## Already in the palette

- Open forms: pay invoice, create invoice, new address, send on-chain, open channel, connect peer
- Navigate to node sections, Fleet, More, Unresolved operations
- Switch node (disabled during in-flight confirmation)
- Capability-gated: blocked forms disabled with reasons
- Selection only navigates/opens forms — never submits money operations

## Reusable seams

- Registry: NODE_DESTINATIONS / GLOBAL_DESTINATIONS / FORM_DESTINATIONS + capability mapping (nav-model.ts) — extend, don't duplicate
- Component: @jfrader/ui `CommandPalette` (grouping, keywords, disabled entries, accessible combobox)
- Dialog: native `<dialog>` + showModal() (autofocus, scroll lock, focus restoration)
- URL: `?palette=1`, push/back dismissal, opener restoration (tested)

## Remaining work (for the spec ticket)

- Matching: case-insensitive SUBSTRING today; no fuzzy ranking. No fuzzy dep in package.json.
- Contextual resource commands (close channel, disconnect peer) without bypassing review
- Keyboard-scope hardening: editable-target/composition/modal-ownership policy for the global handler
- Restyle to the new design system

Bottom line: no blocking subsystem missing; genuine additions are fuzzy/ranked matching, contextual commands, and keyboard-scope hardening.
