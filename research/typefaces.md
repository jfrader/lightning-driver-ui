# Typeface candidates for the warm-black/amber ops aesthetic

Resolution of the research ticket "Typeface candidates for the warm-black/amber ops aesthetic".
Web research; rankings are aesthetic judgment, licensing/axes are verified facts.

## Ranked UI shortlist (exactly four)

All four are SIL OFL-1.1 (self-hostable in an open-source app) with Fontsource packages.

| Rank | Typeface | Weights/axes | Numerals | Character |
| --- | --- | --- | --- | --- |
| 1 | [Geist](https://fontsource.org/fonts/geist) | wght 100–900, upright+italic | tnum supported | Large lowercase, restrained, precise; best integrated developer-console direction with Geist Mono. Risk: reads "default Vercel app". |
| 2 | [Inter](https://rsms.me/inter/) | wght 100–900, opsz 14–32 | tabular figures + slashed zero | Tall x-height, dense-UI safe; Linear itself documents using Inter for UI text. Safest, closest evidenced match. |
| 3 | [Instrument Sans](https://fontsource.org/fonts/instrument-sans) | wght 400–700, wdth 75–100 | tnum + pnum | Warmer, personable neo-grotesque; attractive against warm black/amber without "crypto branding". No lightweight range, no opsz. |
| 4 | [IBM Plex Sans](https://www.ibm.com/plex/) | wght 100–700, wdth 75–100 | default tabular | Open lowercase, industrial details; strongest ops/instrumentation character, more enterprise/IBM than Linear. |

Axes refer to the current Google Fonts distribution. Caveat: Instrument Sans upstream README has a duplicated axis tag; the shipped files are authority.

## Evaluated, not shortlisted
- **Space Grotesk** (OFL-1.1, wght 300–700): appealing technical personality but visual noise in dense nav/tables. Better for branding than the whole UI.

## Data monospace
| Typeface | License | Notes |
| --- | --- | --- |
| [Geist Mono](https://fontsource.org/fonts/geist-mono) — **recommended** | OFL-1.1 | wght 100–900; built for tabular content; cleanest companion to Geist |
| [JetBrains Mono](https://www.jetbrains.com/lp/mono/) | OFL-1.1 | wght 100–800; best identifier clarity (dotted zero, distinct 1/l/I); more code-editor-like |
| [IBM Plex Mono](https://fontsource.org/fonts/ibm-plex-mono) | OFL-1.1 | static 100–700 in Google/Fontsource; natural pairing with Plex Sans |
| Berkeley Mono | **Proprietary — EXCLUDED** | vendor states commercial licenses not compatible with open-source apps |

The current project mono was not inspected; if it is already adequate, replacement is a stylistic choice.

## Financial-table requirements (regardless of family)
- Lining/tabular figures, right-aligned amounts, consistent decimal precision
- Disable programming ligatures for exact identifiers
- Equal-width digits alone do not align decimal points across differently formatted values

## Provenance notes
- Inter: Linear documents using it (see [Linear's redesign account](https://linear.app/now/how-we-redesigned-the-linear-ui)).
- Geist: Vercel, for developer/design interfaces.
- Plex: IBM corporate typeface for web/mobile interfaces.
- No fintech deployment verified for Instrument Sans or Space Grotesk; do not invent associations.
