# Lightning Driver UI

Browser UI for [lightning-driver](https://github.com/jfrader/lightning-driver). It shows status,
balances, channels, invoices, payments and pending operations for LND (gRPC or REST) and Core
Lightning (REST) nodes, plus read-only chain, mempool, storage and peer data for Bitcoin Core. The
nodes come from the backend's configuration.

The backend is the Rust API server: it holds the node credentials, enforces each node's policy and
performs every node action. The browser only talks to `/api/v1` on its own origin.

Sign in with a passkey, a Nostr key through a NIP-07 extension, or an operator password. The app is
Vite, TanStack Router and TanStack Query on [@jfrader/ui](https://ui.jfrader.com) and
@jfrader/tokens.

![Node overview, channel inspection and invoice review in Lightning Driver UI](docs/screenshots/walkthrough.webp)

Demo data: overview, channel details and invoice review. The walkthrough stops before payment confirmation.

## Screenshots

![Node overview: balances, recent payments, quick actions and node policy](docs/screenshots/overview.png)

| Channels and the channel inspector | Reviewing a payment |
| --- | --- |
| ![Channels with one selected, the inspector showing capacity, balances and state](docs/screenshots/channels.png) | ![A payment review with its fee cap, recipient and the passkey confirmation](docs/screenshots/review.png) |

<img src="docs/screenshots/phone-channels.png" alt="Channels as cards on a phone" width="280">

`npm run screenshots` refreshes the PNG screenshots.

## Setup

Requires Node 24 and npm.

```sh
npm ci
npm run dev
```

`npm run dev` serves on `http://127.0.0.1:5173` and proxies `/api` to a backend on loopback,
`http://127.0.0.1:8080` by default. Set `LIGHTNING_DRIVER_DEV_API_ORIGIN` to another loopback origin
(`127.0.0.1`, `localhost` or `[::1]`) if needed; any other host is refused. The backend must be
configured with the dev server's origin for its Origin and CSRF checks.

In production, build static files with `npm run build` and serve `dist/` from the same HTTPS origin as
the API, with `/api/v1/*` routed to the API server and every other path falling back to `index.html`.

### Deployment security headers

The static server/reverse proxy must send these response headers on HTML, including SPA
fallbacks. Header enforcement belongs to the backend deployment, not Vite's preview server.

```http
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
```

Scripts and lazy chunks load from the same origin; no inline script or `unsafe-eval` is
required. Emotion, theme variables and charts require inline styles. The favicon uses a
data URL. API requests are same-origin. For NIP-46 remote signing, append the explicitly
approved `wss://` relay origins to `connect-src`; relay URLs outside that allowlist must
remain blocked. Do not enable arbitrary HTTPS/WebSocket destinations. NIP-07 extensions
do not require an additional page connection destination.

Keep CSP in a response header: `frame-ancestors` is not enforced in a meta CSP. The existing
referrer meta tag is a fallback, not a substitute for the response headers. Serve static
assets with correct MIME types and `nosniff` too.

Before deployment, run `npm run test:browser -- tests/browser/deployment-policy.spec.ts`
to check the production bundle against this baseline policy. On the deployed HTTPS origin,
inspect `curl -sSI "$ORIGIN/login"` and `curl -sSI "$ORIGIN/nodes/lnd-lab"` for all three
headers; inspect an actual JS asset URL for its MIME type and `nosniff`. Then exercise
sign-in, a node page, a chart and (if enabled) the approved remote signer in Chromium with
the console open: no CSP violations, no blocked required requests. The browser test injects
headers locally; it does not prove that the deployment sends them.

## API contract

`contract/openapi.v1.json` and `contract/examples.v1.json` are consumer copies of the frozen API v1
owned by the backend (GURI-2908, Specify and implement the Lightning node-manager MVP). Do not edit
them. `npm run api:generate` checks their SHA-256 against the frozen revision and regenerates:

- `src/api/generated/schema.ts`: types (openapi-typescript 7.13.0);
- `src/api/generated/validators.js`: response and request validators (Ajv standalone with
  ajv-formats, bundled with esbuild into one self-contained ES module), so malformed amounts,
  timestamps, IDs or over-long strings are rejected before rendering.

To adopt a new frozen revision, copy both files, update the hashes in `scripts/api-contract.mjs` and
run `npm run api:generate`.

## Checks

| Command | What it does |
| --- | --- |
| `npm run api:check` | Contract snapshot hashes and generated files are current |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript project build, no emit |
| `npm run test` | Vitest behavior tests (jsdom, MSW with contract fixtures, 2 workers) |
| `npm run build` | Typecheck and production build |
| `npm run budget` | Builds and enforces the JS, chart/widget closure, motion, CSS, font and preload caps in `bundle-budget.json` |
| `npm run test:browser` | Playwright tests in headless Chromium at 390 px and 1280 px against a fresh production build, including 44 px targets, forced colors, 200% zoom, reduced motion and the phone tab-bar clearance |
| `npm run verify` | `api:check`, `lint`, `typecheck`, `test`, `build`, `budget` and `test:browser`, in that order |
| `npm run test:e2e`, `test:e2e:passkey`, `test:e2e:restart` | Opt-in real-node suite against disposable Polar/Docker regtest containers: both journeys, the passkey scenario alone, or the daemon restart drill. Needs Docker, Chromium and `LIGHTNING_DRIVER_BACKEND` pointing at a checkout with a built release API; not part of `verify` |
| `npm run screenshots` | Refreshes the PNG screenshots in `docs/screenshots` from a fresh production build at 1440×1000 and 390×844; not part of `verify`, because it writes files |

`test:browser` needs a Chromium for Playwright: either `npx playwright install chromium`, or an
existing binary through `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium`. It starts and stops
its own preview server on `127.0.0.1:4317`; `screenshots` uses its own on `127.0.0.1:4318`.

The default Vitest and Playwright tests serve the frozen contract fixtures at the network boundary
(MSW in Vitest, `page.route` in Playwright). The opt-in e2e suite is what exercises the real backend,
real passkeys and real nodes; the README screenshots use the same fixtures as the default tests.
`tests/e2e/README.md` covers the stack, the scenarios and the CI dispatch.

### Performance budget

`bundle-budget.json` retains the initial JS baseline and its 0.5% tolerance (1 kB floor).
All other limits are hard allowances: fonts use raw WOFF2 bytes; CSS and JS use gzip level 9.
The gate requires emitted HTML/CSS and every static chunk import. Font preloads must resolve
to emitted WOFF2 assets declared by an emitted CSS `@font-face`, with the same resolved URL.
Zero fonts/preloads is valid before fonts are introduced.

Widget roots are modules under `src/features/overview/` and modules named with `Sparkline` or
`sparkline` under `src/`; keep new widgets within that boundary. Their static closure excludes
initial chunks and the separately budgeted chart closure, counting shared chunks once.
The existing chart roots are `src/charts/ShareBarChart` and Recharts modules, not every file
in `src/charts/`: a standalone SVG sparkline belongs to the widget allowance.
Chart library modules must remain outside the initial closure. Motion counts every chunk
containing `motion`, `framer-motion`, `motion-dom` or `motion-utils` modules, including secondary
chunks; unrelated dependencies such as React are not motion bytes. Mixed chunks are charged
in full, not estimated from uncompressed module lengths.

`dependencyOffset` records measured initial gzip bytes and the top-level runtime dependencies
already shipped there. A new top-level dependency in that closure must leave total initial gzip
at or below that baseline, without the initial-route tolerance. The gate cannot attribute net
savings to individual packages: reviewers must verify each addition's incremental production
gzip cost and an equal removal in the same budgeted area, including lazy areas. Lazy-loading
is not an offset. Font assets use their allowance. Native motion, font coverage/display/fallback
metrics, preload CORS/type attributes, and browser loading/geometry remain review
and browser-test policy. Budget or dependency-baseline increases require a separately justified
decision; automatic `--record` is disabled.

The measured initial dependency set contains nine direct dependency names. `react-is` is included:
the build emits its `cjs/react-is.production.min.js` and `index.js` modules from the nested
`hoist-non-react-statics/node_modules/react-is` package into the initial `index` chunk, despite
having no source import. The other eight configured names were confirmed in that chunk
(`@emotion/react`, `@jfrader/tokens`, `@jfrader/ui`, `@simplewebauthn/browser`), `vendor-tanstack`
(`@tanstack/react-query`, `@tanstack/react-router`), and `vendor-react` (`react`, `react-dom`).
`nostr-tools`, `qrcode.react`, and `recharts` appear only in lazy chunks. Package matching uses
the innermost `node_modules` segment so nested runtime packages are not mistaken for their parent.

## Amount entry

Amounts, fee rates, invoice expiry and ports are plain text fields. They accept ASCII digits and, for
amounts, one decimal point (`1500.5`). Anything else (spaces, commas, grouping, signs, exponents,
other numerals) stays as typed and is rejected. Amounts are displayed with the browser locale.

## Limitations

- Passkey ceremonies in `npm run test:browser` use a stubbed helper. The opt-in `test:e2e:passkey`
  runs a real WebAuthn round-trip against the backend with Chromium's virtual authenticator.
- Password sign-in uses the backend's Argon2id hash and creates a session whose
  `auth_method` is `password`. Passkey step-up for sensitive operations is unavailable
  to a password session; the API's `reauth.mode = "recent"` approves operations during
  the configured window, otherwise the app asks the operator to sign in again.
- Nostr sign-in uses a NIP-07 browser extension. NIP-46 remote signing and mobile bunkers are not
  implemented; the login page shows `No Nostr extension found.` when the browser has none.
- CLN on-chain rows report txid, block, outputs and confirmations when the CLN tip reconciles.
  CLN's `listtransactions` does not expose wallet net, direction, fee or block time, so those
  stay `Direction unknown` / `Not reported`; there is no wallet-net amount to show.
- A Bitcoin Core node is read-only in this UI: chain, peers, mempool and storage. There are no wallet
  balances, peer controls or operations.
- A node that serves as a watchtower reports its identity, listeners and URIs. LND exposes no client,
  session or backup list for the serving side.
- The initial route is one chunk (about 1 MB, 273 kB gzip), including the generated validators.
  Recharts lives only in the lazy `src/charts/` chunk (about 87 kB gzip), loaded on the first chart.
