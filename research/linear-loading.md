# Linear.app loading anatomy

Resolution of the research ticket "Linear.app loading anatomy: how the cursor state really behaves".
Implementation-verified from Linear's production JavaScript/CSS bundles (fetched from linear.app).

Primary sources (build-hashed URLs, may expire):
- JS: https://static.linear.app/client/assets/startup-root.Bds5astW.js — search `data-loading-caret`, `positionedLoaderCaret`, `keepContentVisible`, `WUn=1e3,GUn=1500`
- CSS: https://static.linear.app/client/assets/style-sJ2KzhUp.css — search `sx-69pro1-B`
- Theme: https://static.linear.app/client/assets/startup-entry.DvFP3lsd.js — `--sx-3zwjav` → `labelBase`

## Anatomy

| Aspect | Verified finding |
| --- | --- |
| Shape | Empty CSS rectangle, 8 × 16 CSS px, 2px corner radius. Block-like, NOT an underscore or `▊` glyph. |
| Color | Theme `labelBase` foreground token — no universal hex. |
| Placement | Absolute `top:14px; left:10px` relative to its containing block; a `noPadding` variant uses `left:0`. |
| Blink | 1s repeating, `cubic-bezier(.25,.46,.45,.94)`; opacity 1 at 0–40%, .2 at 50–90%, back to 1. Soft dim, never fully off. |
| Appearance delay | Starts at opacity 0; default 1000ms animation delay; a dialog use in the same bundle uses 350ms. |
| Trigger | Wrapper accepts explicit `isLoadingData`; otherwise checks navigation `state === "loading"` and workspace-bootstrap conditions. NOT every route push, NOT every fetch. |
| Removal | Removed when its managed loading state ends, subject to the anti-flicker rule below. |

## Anti-flicker timing (important)

Loading-state hook, measured from loading start:
- Completes **before 900ms** → release immediately; the delayed caret normally never became visible.
- Completes **900ms to <1500ms** → retain loading until **1500ms**.
- Completes **≥1500ms** → release immediately.

A load that approaches the appearance threshold gets a stable visible interval instead of a brief flash. There is NO mandatory 1.5s delay on every navigation.

## What renders around it

Content-local wrapper, not a full-screen overlay:
- Children stay mounted.
- Default: wrapper opacity 0, applied after 500ms delay over 100ms; on end, zero delay/duration.
- `keepContentVisible` allows retaining content while loading.
- Wrapper content is marked `inert` while loading.
- The caret renders no skeleton. No verified coupling to a route crossfade or the View Transitions API.

## Provenance

- Mobile observation (reported, unmeasured): https://x.com/ramanvibes/status/1841717166762250422
- HN anecdote re: "fake blinking cursor": https://news.ycombinator.com/item?id=44835638
- Linear changelog 2023-09-28 (loading animation improved; not confirmed to be the caret): https://linear.app/changelog/2023-09-28-resize-images
- Linear 2019 startup logo animation is a DIFFERENT loader: https://linear.app/changelog/2019-05-09-first-time-user-experience
- NOT found: an attributable designer writeup of terminal-cursor inspiration, or a verified GIF of the pattern. "Terminal-inspired" is interpretation, not established intent.

## Still unverified (for the spec ticket to decide)
- Exact below-header placement per route and shell persistence across routes
- Which background operations pass `isLoadingData`
- Relationship to Linear's own route crossfade (the caret wrapper is not a symmetric crossfade)

## Spec-input bullets
- 8×16px rounded block, 2px radius; CSS element, not a glyph
- Theme foreground color (`labelBase` equivalent)
- Local top-left anchor: 14px down, 10px across; optional zero horizontal inset
- Delayed visibility: default 1000ms, configurable per use (350ms dialog variant exists)
- Soft repeating blink 100% ↔ 20% over 1s
- Anti-flicker hold: loads finishing in 900–1500ms hold until 1500ms
- Content-local state: children can fade out or stay (`keepContentVisible`); inert while loading
- Driven by navigation/data/bootstrap state, not unconditional

**Conflict to reconcile with the charting decision "cursor always shows, no threshold":** measured Linear behavior delays the caret ~1s and suppresses sub-900ms flashes entirely. Fran's stated preference was always-show through the transition. The loading-system ticket opens with this reconciliation.
