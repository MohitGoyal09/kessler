# Kessler logo: usage guide

## The idea
**Shedding K.** A K whose lower leg breaks into debris: one collision makes the debris for the next. It names the Kessler syndrome (Donald J. Kessler, NASA, 1978) and the product's finding: a failure learned at one centre and never passed on becomes the next centre's failure.

## Files (`docs/brand/logo/`)
| Use | File |
|---|---|
| Symbol, master | `final/kessler-symbol.svg` |
| Symbol, small sizes (16–32 px) | `final/kessler-symbol-small.svg`: heavier stem, two larger fragments |
| Horizontal lockup (primary) | `final/kessler-horizontal.svg`: the symbol is the K of "Kessler" |
| Stacked lockup | `final/kessler-stacked.svg`: symbol over the name, for square spaces |
| Wordmark only | `final/kessler-wordmark.svg` |
| Black, white, brand colour | `kit/symbol/`, `kit/horizontal/`, `kit/stacked/` (SVG + PNG) |
| Web icons | `kit/symbol/favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192/512.png`, `maskable-512.png`, `site.webmanifest`, `head-snippet.html` |
| App icon | `kit/symbol/kessler-symbol-app-icon.svg` (white mark on ink tile) |
| In code | `web/src/components/brand/KesslerMark.tsx`: `KesslerMark` (symbol), `KesslerLogo` (lockup), both `currentColor` |
| Presentation | `kit/presentation.html`, `kit/slides/` |

All files are outlined paths: no live text, no rasters, no filters.

## Colour
| Name | HEX | RGB | Use |
|---|---|---|---|
| Ink | `#0A0A0A` | 10 10 10 | The mark on light grounds (default) |
| Paper | `#FAFAFA` | 250 250 250 | The mark on dark grounds |
| Telemetry Cyan, dark | `#0A6F86` | 10 111 134 | Brand colour on light grounds (5.8:1 on white) |
| Telemetry Cyan, light | `#4CC9E4` | 76 201 228 | Brand colour on dark grounds (10.2:1 on `#0A0A0A`) |

The mark is one colour. Default is ink on paper or paper on ink; cyan is for brand moments (a landing field, a sticker), never for the debris alone.

## Type
Instrument Sans SemiBold (600), tracking −1.5%, outlined in the lockup files. The font is OFL-licensed, which allows use in a logo. Body text: Instrument Sans; data: JetBrains Mono.

## Clear space and minimum size
- **Clear space:** the width of the largest debris square (34 units on the 256 grid, about 13% of the symbol's height) on every side.
- **Minimum size:** symbol 16 px (use the small-size cut below 32 px); horizontal lockup 18 px tall on screen, 6 mm in print.

## Don'ts
- Don't redraw the debris (more fragments, rounded dots, other angles) or close the gap between the leg and the stem.
- Don't place a second K beside the symbol: in the lockup the symbol *is* the K.
- Don't add gradients, glows, outlines or shadows; don't stretch, rotate or recolour parts of the mark.
- Don't set the mark on busy imagery without a solid ink or paper field behind it.

## Notes
- **Trademark:** not searched. Run a professional trademark search before any commercial use.
- **Tests run:** 16/24/32/64 px renders, one-colour and reversed versions, and the library similarity check. Orbit-ring marks (React, Apollo, Lua) were avoided on purpose.
