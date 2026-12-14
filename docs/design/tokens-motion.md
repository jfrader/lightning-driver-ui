# Design tokens, motion & light parity

## Problem Statement

Lightning Driver UI already has a coherent warm near-black and amber identity, monospace financial values, compact radii and restrained elevation. The redesign should strengthen that identity rather than replace it with Linear’s palette.

The weakness is semantic hierarchy: borders, labels, metadata and inactive controls compete at similar contrast levels. Amber carries too many meanings. Missing values attract attention through italics, while important outcomes such as “Succeeded” appear understated. Downscaled walkthroughs amplify these problems. Light mode has a complete palette but needs equally deliberate visual hierarchy.

The existing appearance provider already resolves dark, light and system preferences, updates the document theme and supplies app-owned tokens to the shared theme. Motion currently includes overlapping view-transition styling in the provider and stylesheet. The solution must work through these existing contracts without changing either shared library.

## Solution

Define one app-owned semantic ladder, mirrored deliberately between dark and light themes, and one small motion vocabulary.

Preserve existing theme names and consumption patterns. Give each surface, text level, border and interaction state a specific job. Reserve amber principally for selection and links; distinguish actions through high-contrast filled controls and money through neutral monospace typography. Encode status with literal text and a stable marker grammar, never hue alone.

Use dark mode as the reference composition, with light mode meeting the same behavioral, contrast and hierarchy requirements. Centralize motion values and app-level motion utilities, including reduced-motion behavior.

## User Stories

1. As a node operator, I want primary values to stand apart from labels, so that I can scan a dense screen quickly.
2. As a node operator, I want important metadata to remain readable, so that quieter styling does not hide operational information.
3. As a dark-mode user, I want distinguishable canvas, content and overlay surfaces, so that I understand the screen’s layers without excessive borders.
4. As a light-mode user, I want the same hierarchy and interaction cues, so that light mode feels equally complete.
5. As a system-theme user, I want appearance to follow my operating-system preference, so that the interface remains appropriate to my environment.
6. As a user switching themes, I want my current selection and work preserved, so that appearance changes do not interrupt a task.
7. As a user reviewing transactions, I want financial values distinguished through monospace alignment rather than amber, so that money is not mistaken for an action.
8. As a user navigating lists, I want selected items to have a persistent structural cue, so that selection is distinguishable from hover.
9. As a user following links, I want a non-color link cue, so that actionable text is recognizable without relying on amber.
10. As a user submitting an operation, I want the primary action to have a clear filled treatment, so that it is distinguishable from navigation and selection.
11. As a user with a color-vision deficiency, I want statuses expressed through words and distinct markers, so that success, pending and failure remain distinguishable.
12. As a user reviewing incomplete data, I want missing values to remain quiet but explicit, so that absence is not confused with zero or a loading state.
13. As a keyboard user, I want a consistent visible focus indicator, so that I can locate my next action on every surface.
14. As a keyboard user, I want focus to remain distinct from selection, so that I know which control will respond.
15. As a pointer user, I want restrained hover and pressed feedback, so that controls respond without moving surrounding content.
16. As a user opening an inspector, I want its entrance to explain the relationship to the selected record, so that I retain context.
17. As a user changing pages, I want a brief transition without staggered content reveals, so that navigation feels continuous and fast.
18. As a reduced-motion user, I want every interaction to work without movement, blinking or waiting for animation, so that accessibility does not reduce functionality.
19. As a phone user, I want selection, focus and status cues that do not depend on hover, so that touch interaction remains clear.
20. As a phone user, I want readable amounts and usable controls at enlarged text sizes, so that density does not prevent operation.
21. As a user watching a scaled walkthrough, I want labels and statuses to remain distinguishable, so that the interface is understandable below its original capture size.
22. As a user displaying localized amounts, I want separators and unit labels to fit without truncating financial meaning, so that I can read values accurately.

## Implementation Decisions

### Existing theme contract and scope

- Keep palette, shape, font and motion values in the app-owned theme override and app stylesheet. Do not modify or fork shared theme generators, token packages or components.
- Continue consuming existing `theme.color`, `theme.space`, `theme.font`, `theme.textSize`, `theme.fontWeight` and `theme.motion` contracts.
- Preserve the appearance provider’s preference persistence, system resolution, document theme attribute and synchronous theme application.
- This specification defines the contract consumed by companion screen/component specifications. A palette change cannot fix incorrect semantic assignments, italic missing-value markup or neutral outcome badges by itself. Those consumer corrections remain app-level work in their owning specifications.
- Do not introduce broad element selectors or selectors tied to generated component class names to simulate those consumer corrections.

### Surface ladder

Retain **two background roles and four surface roles**:

| Existing role | Responsibility |
|---|---|
| `bg` | Main application canvas |
| `bgSoft` | Persistent shell and subordinate background regions |
| `surface` | Working content and controls |
| `surfaceRaised` | Inspectors, menus, dialogs and elevated interaction surfaces |
| `surfaceHover` | Temporary interactive hover treatment |
| `surfaceInset` | Recessed technical or read-only regions |

These are semantic roles, not six mandatory nested boxes. Prefer spacing and surface changes over enclosing every group in an outline.

Retain compact radii and thin outlines. Ordinary content receives no shadow; overlays use surface separation, an appropriate border and the existing scrim. Do not increase elevation merely to compensate for weak contrast.

### Border ladder

Retain **four border roles**:

- `borderSubtle`: optional row separators and decorative divisions.
- `border`: section and surface boundaries.
- `borderStrong`: emphasized structural boundaries.
- `borderControl`: control boundaries where recognition depends on an outline.

Decorative separators may remain quiet. Required control boundaries must meet 3:1 contrast against adjacent colors. Do not make every separator meet control-outline contrast; that would recreate the excessive-border problem.

Focus remains a separate semantic role, `focusRing`, not a fifth structural border level.

### Text ladder

Retain **three readable text tiers**:

- `text`: primary values, headings, entered content and consequential outcomes.
- `textMuted`: labels and supporting explanations.
- `textSubtle`: tertiary timestamps, identifiers and supplemental metadata.

All normal-sized informational text must meet at least 4.5:1 contrast on its actual supported background, including hover and selected surfaces. Aim for 7:1 for primary text on the main working surfaces.

Disabled controls are an interaction state, not another metadata tier. Keep reasons for unavailability readable. Never dim an entire container when doing so would also dim useful information.

Missing values use upright, readable secondary text and a literal existing absence label where available. Do not use italic styling as their distinguishing feature, and never render absence as zero.

### Accent-disambiguation rule

This is the rule companion specifications should reference:

**Amber identifies selection and links; high-contrast fill identifies primary actions; neutral monospace typography identifies money.**

- Selected navigation and rows combine a soft amber treatment with a persistent edge, underline or equivalent structural marker.
- Inline links use `accentText` plus an underline. Hover must not be their only non-color cue.
- Primary non-destructive actions use a strong filled neutral treatment with contrasting text: light fill in dark mode, dark fill in light mode.
- Secondary actions use neutral outlined or quiet treatments.
- Destructive actions retain the danger family and explicit action wording.
- Amounts, fees and balances use neutral text, monospace and tabular numerals. Financial category alone does not earn amber.
- Preserve the existing accent token family for shared components; do not redefine `accent` as neutral globally to recolor buttons. Action consumers must use the appropriate app-level treatment through supported styling APIs.

### Status grammar

Use the existing semantic color families, with readable text and a stable adjacent marker:

| Meaning | Color family | Non-color encoding |
|---|---|---|
| Succeeded, healthy, connected | Green `success` | Filled circular marker and literal status |
| Pending, attention, awaiting confirmation | Amber `warning` | Outlined diamond and literal status |
| Informational, in progress | Blue `info` | Outlined circular marker and literal status |
| Failed, destructive error | Red `danger` | Existing failure glyph or crossed marker and literal status |
| Unknown, unavailable, inactive | Neutral | Dash marker and explicit status |

The existing warning palette is coral. Moving it to warning amber is an intentional change: warning amber is permitted only within explicit status/alert grammar, not as an unlabeled accent.

Markers are decorative when adjacent text communicates the same status. Shape differences must survive grayscale and forced colors. Do not rely on the globally compact `radius.full` override to create actual circular status dots.

Statuses do not blink or pulse indefinitely. “Succeeded” must remain recognizable without opening an inspector.

### Focus states

- Use one 2px focus-visible outline with a 2px offset where space permits.
- Maintain at least 3:1 contrast with adjacent surfaces in both themes.
- Provide an outline distinct from a selected item’s edge or underline.
- Inspect clipped and inset focus treatments explicitly in tabs, scroll containers and overlays.
- Never delay focus appearance through a transition. Preserve system-color focus visibility in forced-colors mode.

### Motion vocabulary

Override existing generic motion slots rather than introducing a parallel duration hierarchy:

| Token | Value | Use |
|---|---:|---|
| `motion.duration.fast` | 120ms | Hover and pressed-state color/border feedback |
| `motion.duration.base` | 180ms | Page and theme crossfades |
| `motion.duration.slow` | 240ms | Larger panel entrance |
| `motion.duration.presence` | 240ms | Inspector/drawer presence |

- Standard and presence easing share `cubic-bezier(0.2, 0, 0, 1)`.
- Drawer entrance combines opacity with at most 16px translation toward its final position. The quick response and long settling tail provide spring-like feel without overshoot, bounce or a physics dependency.
- Drawer exit uses 180ms standard easing. Do not delay state changes, focus restoration or navigation until exit completes.
- Hover and active transitions affect only explicitly named colors, borders and opacity. Do not use `transition: all`, row scaling or height animation.
- Page changes use one crossfade, not per-card entrance choreography.
- Theme changes switch token values atomically beneath the existing snapshot crossfade. Never tween individual foreground and background colors through potentially inaccessible intermediate combinations.
- Reuse the provider’s existing view-transition behavior. The stylesheet must agree with its generic token values rather than establishing competing timings.

`src/features/appearance/motion-tokens.ts` defines the slots and easing. `motion.ts` applies them to the document and theme scopes (including portals) and supplies snapshot and reduced-motion rules to the appearance provider. The pending boundary receives the numeric base duration via config.

The loading cursor is a status indicator, not an interaction transition or editable caret. Start at full opacity and repeat a soft one-second blink from 1 to 0.2 and back using cubic-bezier(.25,.46,.45,.94) while active. Under reduced motion it stays fully visible.

### Reduced motion

When reduced motion is requested:

- Remove translations, decorative blinking and snapshot animations.
- Apply interaction states immediately.
- Collapse app-owned transition and animation durations to zero.
- Keep focus, selection, loading labels and status changes fully visible.
- Ensure opening, closing and navigation work without animation events firing.
- Cover overlays and portal-rendered content, not only the main page.
- Respond when the preference changes during the session.

### Light-mode parity

- Use exactly the same semantic roles, state mappings and motion rules.
- Preserve the warm light canvas and brighter working surfaces. Do not mechanically invert dark values.
- Tune amber text darker for legibility, with separate soft selection backgrounds and sufficiently distinct borders.
- Use dark neutral primary-action fills with light text.
- Validate every readable text role against all surfaces on which it is used, including alpha-composited status and selection backgrounds.
- Keep the same information density, control geometry, marker shapes and disclosure behavior. No light-only layout fork or missing state.
- Maintain native light `color-scheme` behavior for form controls and scrollbars.

### Font slots

Keep `font.sans` and `font.mono` as the existing family slots, with the existing size, weight and line-height ladders supplying hierarchy. The separate typography specification supplies family values and metric-sensitive refinements.

Financial values retain monospace and tabular-number behavior regardless of the selected family. This specification does not introduce another display-font role.

## Testing Decisions

- Use the existing theme/palette construction seam to check dark/light role completeness and supported overrides. Do not snapshot entire generated token objects or assert arbitrary hexadecimal values.
- Extend existing browser journeys with computed-style assertions on actual rendered controls and content. `tests/browser/text-size.ts` provides the established pattern for reading computed styles; it is not itself a contrast test.
- Calculate contrast from rendered foregrounds and composited backgrounds. Cover primary, muted and subtle text; links; filled actions; status text; control borders; selected states; and focus indicators.
- Verify semantic outcomes: money is neutral and monospace, primary actions are filled, selected rows retain a non-color cue, and each status has literal text and the prescribed distinguishable marker.
- Exercise dark, light and system preferences, persistence across reload, and operating-system scheme changes. Check both the document theme attribute and the theme actually painted by ordinary and portal content.
- In normal-motion browser contexts, assert computed durations and easing for representative hover, page and inspector interactions. Inspect animation presence and final geometry rather than comparing screenshots.
- In reduced-motion contexts, verify immediate final states, absent decorative animation, working dismissal and focus restoration, and no dependence on animation completion callbacks.
- Test preference changes while an inspector is open. Exercise the no-view-transition fallback.
- Hold a page prerequisite pending and verify continuous cursor repetition and a stable visible reduced-motion state.
- Run axe without suppressing contrast failures. Retain explicit painted-focus and forced-colors inspection; computed styles alone do not prove either.
- Follow `docs/visual-qa.md` across its screen/state inventory, in **both themes**, at normal and 200% text-only sizing. Include loading, error, empty, disabled, selected, hover, focus and inspector states.
- Use the documented portrait sizes, short landscape and breakpoint neighbors, but derive transition boundaries from current configuration. The current aside breakpoint is **84rem**, while the QA document still describes **80rem**; include actual 84rem neighbors rather than claiming the older samples cover that transition.
- Render en-US and de-DE amount-heavy screens at 390px and 1440px. Check document overflow, permitted nested scrolling, complete financial values and phone targets of at least 44×44px.
- Manually inspect scaled walkthrough captures for hierarchy degradation. Screenshots are evidence, never pixel-diff assertions.
- Use isolated Chromium contexts and synthetic API fixtures. Record automated results separately from manual PASS/FAIL/BLOCKED/NOT RUN verdicts.
- The implementation gate is `npm run verify`, followed by the scoped manual visual-QA matrix. No verification was executed for this read-only specification.

## Out of Scope

- Choosing the typeface or adding font assets.
- Changes to either `@jfrader/*` shared library.
- Replacing the icon set.
- Redesigning navigation, transaction flows or API behavior.
- Adding a physics animation dependency or decorative page choreography.
- Print styling and an energy-saving mode: not applicable to this workstream.
- Implementing companion screen-specific markup changes within this foundational token specification.

## Further Notes

The typography specification is a dependency for final font values and layout sign-off, not for implementing semantic color or motion roles. Re-run metric-sensitive checks after the fonts land.

The configured display locale follows the browser. German number formatting can change separator, fraction and unit-space requirements; do not assume en-US widths or hardcode locale data. Continue using the existing locale-aware formatting path. de-DE is a required stress sample, not proof of coverage for every locale.

The requested `to-spec` skill was not available in the exposed skill catalog or the inspected local skill location. This specification follows the supplied template. No repository files were modified.

**Seams:** Existing app palette/theme construction and AppearanceProvider preference resolution; existing browser fixtures and computed-style/text-size helpers; one new app-level motion-utility seam shared by hover, presence, view transitions and reduced-motion behavior.
</subagent>
