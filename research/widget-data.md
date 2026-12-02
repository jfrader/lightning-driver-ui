# Widget data: API shapes behind the six overview widgets

Resolution of the research ticket "Widget data: the API shapes behind the six overview widgets".
Read-only inspection of `lightning-driver-ui` (UI, src/api/) and `lightning-driver` (Rust backend).
All paths under `/api/v1`.

## Verdicts

| Widget | Verdict |
| --- | --- |
| 1. Activity feed | DATA EXISTS — operations, payments, invoices, transactions; no unified feed |
| 2. Liquidity widget | DATA EXISTS — balances + channels |
| 3. Fee/mempool sparklines | PARTIAL — current snapshots only, NO historical series |
| 4. Node fleet health | PARTIAL — current health/sync exists; Lightning uptime and history missing |
| 5. Payment lifecycle | DATA EXISTS for statuses/stages; no timestamped transition-event history |
| 6. Navigable surface | DATA EXISTS — a ⌘K NavPalette already exists (see research/palette.md) |

## Detail

### 1. Activity feed
- `GET /nodes/{id}/operations` (cursor/limit, `state` incl. `nonterminal`, `kind`), `GET /nodes/{id}/operations/{operationId}`
- `GET /nodes/{id}/payments` (cursor/limit, `status`, newest `created_at` first); also `/invoices`, `/transactions`
- `Operation`: id, node_id, request.kind, state, stage, result, error, created_at, updated_at, last_reconciled_at, optional reconciliation
- `Payment`: payment_hash, amount_msat, fee_msat, destination, state, backend_state, created_at, completed_at
- `Invoice` / `Transaction`: direction, amounts/fees, state, timestamps, confirmations, outputs
- Pages carry freshness, cursor, `truncated`. Overview already renders `RecentPayments` + unresolved-operation `AttentionList`.
- Gap: no unified fleet feed; compose node-scoped sources. Upstream snapshots can omit older records.

### 2. Liquidity widget
- `GET /nodes/{id}/balances`: onchain confirmed/unconfirmed/spendable sat + channel local/remote/spendable msat, observed_at, stale
- `GET /nodes/{id}/channels`: id, peer_pubkey, funding_outpoint, short_channel_id, state, backend_state, private, capacity_sat, local_msat, remote_msat, spendable_msat, close_type
- Existing UI: `BalanceGroups` → `BalanceComposition` → `ShareBar`; per-channel `LiquidityBar` → `ShareBar` → lazy `ShareBarChart`.
- Gap: nullable measurements must stay "not reported"; remote ownership is NOT guaranteed receive capacity; no historical liquidity series.

### 3. Fee/mempool sparklines
- `GET /nodes/{id}/fee-estimates` → economy/normal/priority nullable estimates, each fee_rate_sat_vbyte, target_blocks, estimated_at
- `GET /nodes/{id}/bitcoin` → mempool transactions, vsize, usage; snapshot observed_at, stale
- Existing UI: `BitcoinOverview` shows current mempool counts/size/usage.
- Gap: historical fee/mempool samples do NOT exist. Current-value cards possible; real sparklines require collecting/storing samples (backend change — out of scope).

### 4. Node fleet health
- `GET /nodes` → paginated `NodesPage<NodeSummary>`: identity/label/backend/network/kind, read_only, capabilities, read_availability, unresolved_operation_count, status
- `NodeStatus`: connecting | online | offline | auth_error | config_error | unsupported | identity_mismatch; nullable synced_to_chain, synced_to_graph, block_height, observed_at; checked_at, stale, error_code
- Bitcoin details: blocks, headers, verification_progress_bp, initial_block_download, connections, warnings, uptime_seconds
- Lightning `NodeInfo`: summary, alias, version, freshness — NO uptime field.
- Gap: current health/sync exist; Lightning uptime and historical availability do not.

### 5. Payment lifecycle
- `PaymentState`: pending | succeeded | failed | unknown
- `OperationState`: awaiting_confirmation | dispatching | pending | unknown | succeeded | failed | expired
- `OperationStage`: not_dispatched | submitted | reconciling | broadcast | confirmed | settled | channel_active | channel_closed | completed
- Authorization statuses: not_required | required | authorized | consumed
- Semantics: payment succeeded = settled; channel open = active; close = observed closed; onchain succeeded+broadcast ≠ chain-confirmed. Stages are operation-kind-specific, not one linear sequence.
- Gap: no complete timestamped transition-event history (`OperationTimeline` leaves unrecorded intermediate timings untimed).

### 6. Navigable surface
- Already implemented as `NavPalette` (Ctrl/⌘K) — see research/palette.md.

## Historical-series conclusion
- Historical records EXIST: operations journal, timestamped payment/invoice/transaction records.
- Historical monitoring series DO NOT: fees, mempool, balances/liquidity, fleet health/uptime expose current observations only.

## Widgets whose data is missing or partial
- Fee/mempool sparklines: history missing (current exists)
- Fleet health: Lightning uptime + historical availability missing (current exists)
- Lifecycle: statuses/stages exist, timestamped transition history missing
