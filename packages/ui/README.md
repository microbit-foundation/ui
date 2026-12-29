# @microbit/ui

react-aria-components + Panda CSS primitives with a design language ported from
the Micro:bit Educational Foundation apps' original
[Chakra UI](https://chakra-ui.com/) v2 themes (see
[Chakra UI heritage](#chakra-ui-heritage-and-license)).

The package **ships as source**: components import `styled-system/*`, which
each consumer generates with its own Panda preset stack. There is no build
step and no CSS shipped — the consumer's Panda run produces exactly the styles
its tree uses (`panda codegen` for the `styled-system/*` helpers, the Panda
PostCSS plugin for the CSS).

## App-side installation

The repo's Storybook harness (`apps/storybook`) is a worked example of the
setup below, minus the app/brand presets. Everything an app must do:

1. **Panda preset stack** (`panda.config.ts`): `@pandacss/preset-base`, then
   the **base preset** (`@microbit/ui/base-preset` — the complete micro:bit
   design system), then optionally `@microbit/ui/dense-preset` (the × 0.88
   spacing / × 0.9 font-size density the information-dense apps use), then
   optionally the app's own preset, then optionally a **private brand
   preset** (Foundation colours, licensed fonts).

   Later presets override earlier ones token-by-token — the base recipes and
   semantic tokens reference the brand tokens, which is how a brand swap
   restyles everything without touching recipes. Install
   `@pandacss/preset-base` as a direct dependency: `@pandacss/dev` no longer
   pulls it in, and nothing is added to the stack implicitly. After changing
   an _external_ preset dependency, regenerate clean:
   `rm -rf styled-system && npm run panda` — incremental codegen does not
   detect external preset changes.

2. **Include this package's source** in `panda.config.ts` so Panda extracts
   the styles the components use:
   ```ts
   include: [
     "./src/**/*.{ts,tsx}",
     "./node_modules/@microbit/ui/src/**/*.{ts,tsx}",
   ],
   ```
3. **Resolve `styled-system/*` onto the generated output** for all
   importers, this package's source included — a `styled-system` alias in
   both `tsconfig.json` `paths` and the bundler config (see the
   `viteFinal` in `apps/storybook`'s `.storybook/main.ts`).

   App code imports `css`, `cx`, `cva` and `sva` from `styled-system/css`
   and `styled` from `styled-system/jsx`, not from `@microbit/ui`: Panda
   extracts those only when they are imported from the generated module, and
   a call through a re-export emits no CSS and no diagnostic. What
   `@microbit/ui` does export — the components, the layout patterns,
   `token` — is safe wherever it is used.

4. **Generate and load the CSS** with Panda's PostCSS plugin. Keep Vite's
   default transformer — do **not** set `css.transformer: "lightningcss"`,
   which disables PostCSS. Add a `postcss.config.cjs`:

   ```js
   module.exports = { plugins: { "@pandacss/dev/postcss": {} } };
   ```

   Run `panda codegen` as a `prepare`/`predev` step so the `styled-system/*`
   helpers exist before `tsc`; the plugin generates the CSS during the bundle.
   Import **one** entry stylesheet — first, before app styles — that declares
   the cascade-layer order; the plugin injects the generated CSS into it (the
   declaration must list all of Panda's layers, hence ≥5 names):

   ```css
   /* e.g. src/layers.css, imported once at the app root */
   @layer reset, vendor, base, tokens, recipes, utilities;

   @import "@microbit/ui/reset.css" layer(reset);
   ```

   The `reset.css` import is **required**: it carries the
   `* { border-color; word-wrap }` defaults, which must sit in the bottom
   layer (the legacy-Safari cascade-layer flattening specificity-boosts
   higher layers above CSS it can't see — runtime-injected styles, other
   files). Without it, elements that set a border
   width but no colour render `currentColor` borders.
   The `vendor` layer is for third-party stylesheets: import any vendor CSS
   with `@import "..." layer(vendor)` so it beats the preflight reset but
   loses to app styling. See `apps/storybook`'s
   `.storybook/{layers.css,preview.tsx,main.ts}` + `postcss.config.cjs` for
   the worked example.

5. **react-intl**: an `IntlProvider` above any shared-ui usage. English
   works with no setup (components carry inline `defaultMessage`); for
   other locales compile this package's `lang/ui.<locale>.json` into the
   app's per-locale catalogs as part of the app's formatjs compile step,
   e.g. `formatjs compile lang/ui.fr.json
node_modules/@microbit/ui/lang/ui.fr.json --ast --out-file ...` (multiple
   input files merge; ids are `ui.`-namespaced so they can't collide). This
   keeps the strings in the app's lazily loaded locale chunks rather than
   an eagerly bundled catalog-of-all-locales.

   The `locale` you pass must be the language the app actually renders in,
   which is not always the user's language setting: apps that list languages
   only an embedded product (e.g. MakeCode) is translated into fall back to
   their English catalog for those, and should then pass `en`, keeping the
   chosen language in their own settings for the embed. Everything downstream
   reads this locale as a statement about the rendered page — `<html lang>`
   and `<html dir>` via `SharedUIProvider`, react-aria's text direction and
   built-in strings, `Intl` number/date formatting and plural rules. A catalog
   that loads but has per-message gaps (an incomplete translation) is still
   that language; only a wholesale fallback to the English catalog should
   claim `en`.

6. **`SharedUIProvider`** inside the `IntlProvider`, wrapping the app. It
   passes the locale on to react-aria, which translates its own built-in
   strings (see [Strings](#strings)); without it those follow the browser
   rather than the app's language setting. It also keeps `<html lang>` and
   `<html dir>` in step with the locale, so assistive tech announces the page
   in the app's language and an RTL language lays out the right way round —
   pass `setDocumentLang={false}` where the app doesn't own the document it's
   mounted in (an embedded widget). Also takes an optional overlay-close
   registrar, so the app can dismiss open menus from outside the tree (e.g.
   the Android hardware back button).

   An app that passes `setDocumentLang={false}` **must set `dir` itself**,
   on whatever element it mounts into, if it offers an RTL language. The two
   halves of mirroring read the direction from different places: react-aria
   takes it from the provider locale in JS and mirrors regardless of the DOM,
   while logical properties and Panda's `_rtl` rules match on `dir`. With one
   side mirrored and the other not, components that combine both come apart —
   `Slider`'s thumb moves to the mirrored end while its filled track stays.

7. **`ToastProvider`** once near the root, inside the two providers above.

8. **`installTranslationGuard`** once, early. Page translators such as
   Google Translate replace text nodes, and React then crashes with
   `NotFoundError` when it removes one or inserts before one. The guard
   skips or appends instead, and passes a `TranslationGuardError` to its
   callback for the app to report however it reports other errors. The
   stack only shows React, so the error's message says where in the page
   it happened, as tags and classes (`div.card > p.text`). Call it
   at startup if the logger exists by then:

   ```ts
   installTranslationGuard((error) => logging.error(error.message, error));
   ```

   or from an effect at the app root if the logger is created there,
   returning the result so the patches come off on unmount:

   ```ts
   useEffect(
     () => installTranslationGuard((error) => logger.backgroundError(error)),
     [logger],
   );
   ```

   It patches `Node.prototype` for the whole page. Wrapping text in
   `TextWrap` remains the fix; the guard catches what slips through.

## Upgrading in an app

After bumping the `@microbit/ui` version:

1. `npm install` — the apps' postinstall runs `panda codegen`, but incremental
   codegen does not detect external preset changes, so regenerate clean:
   `rm -rf styled-system && npm run panda`.
2. `npm run i18n:compile` — recompiles the app's per-locale catalogs so new
   and retranslated `ui.*` strings ship (otherwise they fall back to English,
   or stay missing).

## Legacy browser support (Safari < 16.4) — temporary

Panda's output uses CSS that Safari below 16.4 mishandles, and react-aria calls
built-ins that Safari below 16 lacks. If an app must support that far back
(e.g. Safari 14.1 web views), add the app-side wiring below. **All of it is meant to be deleted once the app's support floor rises
past these browsers** — it is wired up entirely by the consuming app, in its
build config and entry module, never in shipped component source. This package's own Storybook does _not_ use
any of it (it targets modern browsers, where these work natively).

Four concerns:

1. **`@layer`** — Safari < 15.4 drops `@layer` blocks wholesale, leaving the
   app unstyled. Flatten them with `@csstools/postcss-cascade-layers` (which
   rewrites layers into `:not(#\#)` specificity fallbacks; ~+8% gzipped CSS,
   mostly compressible).
2. **Logical shorthands + `var()`** — Safari 14.x silently drops
   `padding-inline: var(--…)` and friends (a literal value, or the -start/-end
   longhands, both work). Panda emits these shorthands for its px/py/mx/my
   utilities, so most token spacing collapses. Expand them to longhands with
   this package's `postcss-legacy-safari` plugin (kept logical, so RTL flips).
3. **Media query ranges** — Panda emits breakpoints as `(width < 62rem)`,
   which Safari < 16.4 and Chrome < 104 drop. The minifier's own lowering
   isn't enough: it turns `<` into `not (min-width: 62rem)`, which those
   browsers drop too, so `hideBelow` and the `*Down`/`*Only`/`*To*` conditions
   never apply. Rewrite them to `max-width` with
   `@csstools/postcss-media-minmax` before the minifier sees them.
4. **Missing built-ins** — `build.target` lowers syntax but never adds
   built-ins such as `AbortSignal.timeout`, without which a dialog that focuses
   a text input opens invisibly on touch devices. This isn't only Safari: the
   same calls fail in Chrome below 103 and Firefox below 100. Import this
   package's `polyfills`, which covers what its own dependencies use.
   CI runs `npm run check:browser-apis` to catch a dependency update that needs
   another.

```bash
npm i -D @csstools/postcss-cascade-layers @csstools/postcss-media-minmax
```

```js
// postcss.config.cjs — the legacy plugins run AFTER Panda's (step 4), so
// switch that config to array form:
const {
  expandLogicalShorthands,
} = require("@microbit/ui/postcss-legacy-safari");

module.exports = {
  plugins: [
    require("@pandacss/dev/postcss")(),
    expandLogicalShorthands(),
    require("@csstools/postcss-media-minmax"),
    require("@csstools/postcss-cascade-layers"),
  ],
};
```

```ts
// vite.config.ts — pin the CSS/JS floor. Otherwise the lightningcss minifier
// inherits build.target and downlevels logical longhands into fragile
// :lang()-based physical rules. Keep in sync with package.json "browserslist".
const BUILD_TARGETS = ["safari14.1", "ios14.5", "chrome90", "edge90", "firefox88"];
// ...
build: {
  target: BUILD_TARGETS,
  cssTarget: BUILD_TARGETS,
  cssMinify: "lightningcss", // lightningcss as minifier only, not the transformer
},
```

```ts
// The app's entry module, before every other import, as dependencies may call
// the built-ins while they initialise.
import "@microbit/ui/polyfills";
```

To drop it all: raise `BUILD_TARGETS`/`browserslist` past the affected
browsers, then remove the three legacy PostCSS plugins and the polyfills import (and this
package's `postcss-legacy-safari` and `polyfills` exports).

RTL is fine at this floor, with one thing to know. Panda's `_rtl` condition
emits `:where([dir=rtl], :dir(rtl))`, and `:dir()` is Safari 16.4. At the
pinned targets lightningcss rewrites that arm into a `:lang()` list, leaving
the `[dir=rtl]` arm — which is the one `SharedUIProvider` sets — intact. So
the legacy build matches on `dir` as intended, and additionally on
`lang="ar"` and friends, which modern builds don't. Everything else the
mirroring uses (logical longhands, `text-align: start`, custom properties in
`calc()`) passes through untouched; only logical _shorthands_ need the shim,
as before. `:where()` contributes no specificity, so the RTL rules win on
source order — de-layering preserves it, since it pads later layers rather
than reordering within one.

## The CSS-variable contract

Panda emits every token as a CSS custom property with its default naming —
`{category}-{path}` with dots become dashes, camelCase becomes kebab-case:

- `colors.brand.500` → `var(--colors-brand-500)`
- `colors.surface.statusBar` → `var(--colors-surface-status-bar)`
- `fonts.display` → `var(--fonts-display)`

These names are **API** for styling that lives outside React/Panda — e.g.
CodeMirror highlight styles, xterm themes, or `@microbit/ui-code-view`'s
stylesheet, which reads the `code.*` syntax-highlighting colours. Two rules
keep them stable:

- Never set `hashing` or `prefix` in `panda.config.ts`.
- Brand/app presets may change token _values_, never token _names_.

### What a preset overrides

Colour comes in two layers, overridden for different reasons.

**Ramps** — `gray`, `brand`, `brand2`, `red` and the rest of the base
scales. Rebrand by changing their _values_. `gray` additionally carries a
per-stop contrast contract; re-tint it only luminance-matched, and read the
comment on the ramp in `base-preset.ts` before you do.

**Roles** — what the recipes actually reference, so a value set here
applies wherever the role is consumed. Four groups, namespaced by the CSS
property they belong to:

| group       | what it colours                                              |
| ----------- | ------------------------------------------------------------ |
| `fg.*`      | text and icons                                               |
| `surface.*` | container backgrounds, and the state fills that go over them |
| `fill.*`    | backgrounds of controls _sitting on_ a surface               |
| `border.*`  | borders and control outlines                                 |

A foreground role is not usable as a background, and vice versa — the
surface/fill split is the one that does the real work, so a row's hover
(`surface.*`) and a grey button's hover (`fill.*`) climb different ladders
on purpose.

Plus four component groups, for idioms that are a component fact rather
than a role: `button.*` (the family ships two button idioms —
brand-coloured and black-on-white — and this is the seam between them),
`buttonToolbar.*`, `closeButton.*`, `languageDialog.*`. `focusRing`,
`focusBorder` and the whole-ramp alias `danger` keep their own names.

**`base-preset.ts` is authoritative for the inventory**, and carries the
reasoning for each role in comments.

### Panda does not check these names

**An unknown `semanticTokens` key is accepted silently.** It typechecks, it
generates, and the override never applies — the token keeps the base
preset's value, with no error at build or at runtime.

So assert your preset's keys in a test:

```ts
import { unknownSemanticTokens } from "@microbit/ui/preset-lint";

it("overrides only semantic tokens @microbit/ui defines", () => {
  // `introduces` declares the tokens this preset adds rather than overrides.
  expect(unknownSemanticTokens(appPreset, { introduces })).toEqual([]);
});
```

Check a paired private brand preset from the app too, when it is linked:
the brand repo stays free of a dependency on this package, and the check
runs where the presets actually merge.

That covers names. For values, a green typecheck verifies nothing: resolve
the generated CSS and read them back.

```sh
rm -rf styled-system && npx panda cssgen --outfile after.css
```

The same applies to `colorPalette`: Panda derives its key space from the
union of every stop name across all colour tokens, so a miss emits a var
that resolves to nothing and the declaration is dropped, again silently.
See `docs/hints.md`.

### Tokens whose value is a condition object

Seven tokens hold `{ base, _onDark }` rather than a flat value. Panda merges
an override into a condition object key by key, but a flat value replaces it
outright, so writing the flat form silently drops the on-dark flip:

`fg.strong`, `fill.transparentHover`, `fill.transparentActive`,
`closeButton.bgHover`, `closeButton.bgActive`, `focusBorder`, `focusRing`.

Keep the shape — `{ base }` alone is fine, and keeps the base preset's
`_onDark`:

```ts
focusBorder: { value: { base: "{colors.brand.600}", _onDark: "{colors.white}" } };
```

This is the same silent failure as an unknown key, and it has the same
guard — assert it alongside `unknownSemanticTokens`:

```ts
import { droppedConditionTokens } from "@microbit/ui/preset-lint";

it("never overrides a condition-object token with a flat value", () => {
  expect(droppedConditionTokens(appPreset)).toEqual([]);
});
```

A preset that genuinely wants no flip states it, with both keys equal:
`{ base: X, _onDark: X }`.

Those seven are the whole of the dark-surface mechanism — one
`[data-surface="dark"]` block redefining seven custom properties, and every
component inside it recolours with no per-component rules. The corollary is
that a component painting its own contrasting fill must _not_ consume them:
it sits inside the tag while being light itself. That is what
`buttonToolbar.*` exists for — static values that do not flip.

### Runtime inset variables

Recipes also read a few custom properties that are set at runtime rather
than emitted by Panda. Their names are API in the same way:

- `--safe-area-nav-left` / `--safe-area-nav-right` — the horizontal
  safe-area insets content must stay clear of, as distinct from a camera
  cutout content may flow under. Set by `SharedUIProvider` from an
  app-supplied `safeAreaNavSource`: a native shell with real inset
  metadata (e.g. Android's WindowInsets API via a Capacitor plugin, as in
  ml-trainer), which can tell the navigation bar from a display cutout.
  Consumers read them with the raw `env(safe-area-inset-*)` value as the
  fallback, so contexts without a source — the web included — degrade to
  padding for every inset: conservative, never occluded. Exactly one
  source owns the variables, and the provider is always the writer.

  Don't spell those `var(…, env(…))` expressions out: the spacing tokens
  `safeAreaTop`, `safeAreaBottom`, `safeAreaNavLeft` and `safeAreaNavRight`
  define them once, fallbacks included — `paddingLeft: "safeAreaNavLeft"`,
  or `token(spacing.safeAreaNavLeft)` inside `calc()`/`max()` expressions.
  The raw variable names remain API for styling outside Panda.

- `--window-controls-left` — the width of a shell's window-controls region
  overlapping the top-left of the page (today: iPadOS 26's corner
  adaptation, injected by ml-trainer's native shell). Read with a `0px`
  fallback.

All of these are deliberately physical: they describe screen positions, so
they must not flip with the reading direction. Rules that consume them per
reading-order side mirror them explicitly under `dir=rtl` (see the drawer
recipe's placement variants).

## Dark surfaces

Focus indicators are surface-aware through one tag. The default focus ring
is ink; on a dark surface it must be white, so tag the surface element by
spreading the exported constant:

```tsx
import { darkSurface } from "@microbit/ui";

<header {...darkSurface}>…</header>; // a black toolbar, a coloured sidebar bar
```

Custom properties inherit, so tagging the bar covers the bar itself and
every control inside it — including ones added later. If the tagged element
is focusable, tag one level in instead: its own ring is drawn _outside_ it,
on whatever is behind it. (The Toast does this — the card is dark and
focusable, so the tag sits on its close button.) Portalled overlays (a
modal opened from a dark toolbar) escape the tag with the DOM, which is
correct. Under the hood it is `data-surface="dark"`, which the preset's
`onDark` condition scopes the seven token flips to (listed under
[the CSS-variable contract](#tokens-whose-value-is-a-condition-object)).
The tag does more than focus: inside it, `ghost` buttons and both close
buttons recolour too.

Two rules:

- **Dark surfaces must tag** — the ink ring is near-invisible on them, and
  there is no automatic detection.
- **Tag surfaces, not themes**: "dark" describes the surface's own
  luminance, so tag surfaces that are dark by design (a black toolbar, a
  coloured sidebar bar) rather than anything relative to the app's overall
  look. This is what will let the tag survive a dark mode if we ship one:
  designed-dark surfaces stay dark and keep their tags; everything else
  stays untagged, and a dark mode would flip the untagged defaults via
  token conditions, never via markup.

Rule of thumb for coloured bars: tag when the surface lacks 3:1 contrast
against ink — roughly, darker than the grey ramp's 500.

## Runtime token lookups

For values that feed _computation_ rather than stylesheets (canvas painting,
colour math, inline `style` for data-driven values that Panda's static
extraction can't see), import the runtime lookup:

```ts
import { token } from "@microbit/ui"; // re-exports styled-system/tokens

token("colors.brand.500"); // "#3182ce" — raw value, safe for colour math
token("colors.surface.statusBar"); // "var(--colors-brand2-500)" — CSS contexts only
```

Base tokens resolve to raw values; **semantic tokens resolve to `var()`
references**, which are only meaningful where the browser interprets CSS.
For computation, look up the base token the semantic one points at, or read
the computed style. `token.var("colors.x.y")` returns the variable reference
form explicitly.

## Strings

Components never hardcode user-facing text. The few strings this package
needs internally (close-button labels, toast status announcements) are
react-intl messages with ids in the `ui.` namespace; everything else is
passed in by the caller as already-localized content.

The `lang/ui.<locale>.json` files (formatjs extracted format) are the source
of truth and are shipped as-is (exported at `./lang/*`); consuming apps
compile them into their own per-locale catalogs (see the consumption setup
above). Components also carry the English text inline as `defaultMessage`,
so an app that compiles no catalogs still renders English.

`en` is hand-edited. Every other file holds only what that locale actually
has: `en-US` the handful of spellings that differ from `en`, and each
Crowdin locale the strings translated so far, without descriptions. Apps
backfill from English when they compile, so an untranslated string renders
English rather than blank, and a diff of a translated file shows translation
changes and nothing else.

Translations come and go through Crowdin with
[`@microbit/i18n-tools`](../i18n-tools), configured in the repo-root
`i18n.config.mjs`, which lists every locale a consuming app ships so a string
translated for one app is in place for the next. `npm run i18n:tidy` sorts
and prunes the files (CI checks this); `npm run i18n:download` and
`npm run i18n:upload` need a Crowdin token. The translations-upload workflow
runs the upload from the Actions tab (with a dry-run option), and a weekly
workflow opens a pull request with new translations.

Until this package's Crowdin project is wired up, the non-English catalogs are
pre-Crowdin seeds — some strings AI-drafted, all of them for Crowdin to review
— credited as follows. Translations of the same strings elsewhere in the
micro:bit translation programme: ml-trainer, python-editor-v3 and classroom,
and MakeCode's editor strings, which are not in the pxt repo but can be fetched
per locale from
`https://makecode.microbit.org/api/translations?lang=<locale>&filename=strings.json&approved=true`.
The `ui.toast-status-*` words come from Spectrum 2's InlineAlert catalogs
(`@react-spectrum/s2/intl/*.json`, keys `inlinealert.informative` / `notice` /
`negative` / `positive`), under the same licence and notice as the react-aria
seed below.

### react-aria's own strings

Separately from all of the above, react-aria has built-in strings of its own
and translates them from catalogs it bundles, nothing to do with react-intl.
`SharedUIProvider` hands it the app's locale so the two agree. It bundles 34
locales; of ours, ca, cy, ga-IE, lo and vi (and the `lol` pseudo-locale) are not
among them and fall back to English, and there is no supported way to teach it
more (the rest resolve, including where our id is less specific than
react-aria's — `fr` finds its fr-FR).

Where react-aria lets a prop replace one of those strings, the component
passes our own react-intl message instead, so the string rides `lang/` and
Crowdin like everything else and the missing locales can catch up:

- `ui.numberfield-increase` / `ui.numberfield-decrease` — NumberField's
  stepper button labels
- `ui.toast-region` — the toast region's landmark label (counts the visible
  toasts, as react-aria's does)
- `ui.combobox-trigger` / `ui.combobox-listbox` — the button that opens a
  ComboBox and its popup list
- `ui.select-placeholder` — Select's placeholder when the caller passes none
- `ui.select-row-action` — the name of a `slot="selection"` checkbox in a
  GridList row, read together with the row's content. (A future Table's
  select-all header checkbox shares the slot name and will need its own
  message.)

Their non-English translations were pre-seeded from react-aria's own catalogs
([adobe/react-spectrum](https://github.com/adobe/react-spectrum) at tag
`react-aria-components@1.19.0`, Apache 2.0 — see the notice in
[LICENSE.md](LICENSE.md)) for the locales both sides cover; the five above had
no such source. That provenance is recorded here rather than in `lang/` because
Crowdin roundtrips rewrite those files.

What react-aria does not expose as a prop — live announcements ("2 items
selected"), its hidden dismiss buttons — still comes from its bundled catalogs
and falls back to English in the locales above.

## Chakra UI heritage and license

This package's design language began as a faithful port of
[Chakra UI](https://chakra-ui.com/) v2's, done so the apps it serves could
leave Chakra without a redesign: `src/base-tokens.ts` was snapshotted from
`@chakra-ui/theme`'s default token scales, and the `*.recipe.ts` files were
ported from Chakra's component styles onto Panda config recipes.
However far it evolves from that starting point, it owes its foundations to
Chakra. Thanks to Segun Adebayo and the Chakra UI contributors.

The package is [MIT](LICENSE.md) © Micro:bit Educational Foundation and
contributors; Chakra UI is MIT © Segun Adebayo, and its notice is carried
in [LICENSE.md](LICENSE.md).
