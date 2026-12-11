# Decisions and trade-offs

Each entry: what was decided, why, and what to review.

## Phase 1: Foundation

**Astro 7.5 (latest stable), fully static.** Tailwind 4 via `@tailwindcss/vite`; tokens exposed through `@theme` as CSS variables.

**Page transitions: native cross-document View Transitions (`@view-transition { navigation: auto }`), not `<ClientRouter />`.**
Every navigation loads a fresh document, so GSAP, Lenis, canvases and listeners can never leak or double-bind between pages. That removes a whole class of bugs the spec warns about. It also ships no router JS. Chromium and Safari 18.2+ animate; Firefox does a normal navigation (the spec's "plain fade" fallback is effectively an instant swap there). The card → case-study morph will use `view-transition-name`, which works with cross-document transitions.

**Colour tokens: three spec values failed WCAG AA and were adjusted minimally (same hue).** Checked by `tests/unit/contrast.test.ts`.
| Token | Spec | Used | Reason |
|---|---|---|---|
| dark `--kumkum` | #C8322B | #D45D58 | 3.3:1 on ground-2 (error text) |
| light `--dust` | #776B60 | #6F645A | 4.1:1 on ground-2 |
| light `--turmeric` | #9A6A00 | #885E00 | 3.7:1 on ground-2 |

**Fonts: no layout shift without blocking text.** All faces are `font-display: swap` with metric-matched fallbacks (measured against Arial with fontTools). The hero headline is authored as explicit no-wrap lines (`hero.titleSplit` in the i18n files). A font swap changes width, never line count. The greeting line has a fixed line box. Result: CLS 0.071 → 0.001.

**Portraits.** The two Gemini images in `images/` were cropped to 3:4 and trimmed at the bottom so the Gemini sparkle mark isn't sampled into the dot portrait (`scripts/crop-portrait.mjs`). The footer credits "Portraits made with Gemini." Originals are kept untouched.

**Hero portrait on phones sits above the headline at 64% width.** The image is the LCP element either way. Review whether you'd rather have the headline first on phones.

**Krishna's name stays in Latin script on Tamil pages** (treated like a brand name). Flagged for the Tamil proofreader.

**TODO values** in `src/config/site.ts` print a warning in the dev console and the build log. That warning is intentional, so the build is warning-free only once the TODOs are filled in.

**Playwright uses the installed Chrome locally** (`channel: 'chrome'`). In CI, set `PW_CHROMIUM=1` after `npx playwright install chromium`.

## Phase 4 and scope change (11 Dec 2026)

- **English only.** Krishna asked to drop the Tamil version. Removed: `/ta/` routes, the language switch, `ta.json`, Tamil font (Anek Tamil), hreflang links, the Tamil greeting and all Tamil-only CSS. The i18n helpers (`useStrings`, `localize`) and the `{ en: … }` shape of project content are kept, so adding a language later is a small change. Facts about bilingual *projects* (Adbrum is Tamil + English) stay because they are true.
- **Projects** live in `src/content/projects/*.json` (Zod-validated, `src/content.config.ts`); `src/lib/projects.ts` resolves screenshots through the Astro image pipeline and reads Krishna-only facts (dental label/URL, project years) from `site.projectsInfo`, hiding them while they are `TODO_`.
- **Playable panels** are plain Astro components with small scripts; only the dental panel lazy-loads its code (Three.js, ~130 KB gz) through an IntersectionObserver 400px before the card. Renders on demand: no loop runs while the tooth is still.
- **Reduced motion:** the dental panel becomes the screenshot (spec 8.4). The plot grid, steppers and Jarvis keep working because they have no motion of their own; Jarvis shows answers instantly with the orb still. This deviates from the literal spec on purpose: the interaction is kept, only the motion is removed.
- **Card → case morph:** shared `view-transition-name`s are set in `pageswap` only on the clicked card (and on the next-project panel), so no other navigation creates stray named groups; theme toggles disable them.
- **Panel palettes** are fixed per product (`panelPalettes` in tokens.ts, contrast-tested); case-study pages replace `--turmeric` with a per-project accent tested in both themes.
