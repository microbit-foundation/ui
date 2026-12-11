# @microbit/ui-patterns

Higher-level UI patterns for micro:bit web apps, composed from
[`@microbit/ui`](../ui) primitives. Where `@microbit/ui` provides the
design-system building blocks (buttons, fields, overlays), this package holds
the larger assemblies apps share — recurring page furniture built from those
blocks.

## What's here

- **`LanguageDialog`** — the language settings dialog every app in the family
  carries: a grid of language cards (endonym over English name), split into
  fully/partially supported sections derived from per-language support
  checklists (a language with any unsupported product is partial),
  with a per-product support tooltip and toast, an optional preview footnote,
  an optional "Help translate" footer link, and a primary Close button.
  Selection applies immediately and the dialog closes; state stays with the
  app (props and callbacks only, no store). Endonyms carry `lang`/`dir`
  attributes — with the card's accessible name wired via `aria-labelledby` —
  so assistive tech pronounces them correctly.
- **`languages`** — the family name-book: every language any micro:bit app
  lists, as `{ id, name, enName }` with canonical BCP 47 ids (which are also
  the family's Crowdin codes). Apps indicate support by id — the
  `KnownLanguageId` union makes a typo or mis-cased id a compile error.
- **`getDefaultLanguageId`** — first-run language selection: a `?l=` URL
  hint, then the browser/OS preferences in order, each matched with
  `matchLanguage` against the ids the app allows to be auto-selected; the
  first match wins. The candidate set is the app's call —
  pass a narrowed set where landing a user in a language silently would be
  wrong (e.g. incomplete native-app translations).
- **`matchLanguage`**: matches one language tag to one of the app's ids:
  the same tag, else a variant of the same language in the same script
  (`en-GB` → `en`, `pt` → `pt-BR`), never across scripts (`zh-CN` isn't
  `zh-TW`).
- **`initDocumentLanguage`**: sets `<html lang>` before the app loads, to
  the language setting if the app's UI is translated into it, otherwise
  `en` (so Google offers to translate the English page), and
  `translate="no"` in a tab the user switched to our translation from
  `TranslationOfferDialog`. Chrome decides whether to translate before the
  app renders, so call it from a script in `<head>`.
  `@microbit/ui-patterns/startup` exports it with the matching, without
  React, for that script.

- **`TranslationOfferDialog`**: shown when Google Translate is
  translating the page into a language the app has its own translation
  for. It offers to switch, through a callback the app supplies, which
  typically saves the setting and reloads. `useTranslatorLanguage` is the
  detection on its own. The text is plain English, since only users of
  Google Translate see it, and it's translated for them.

- **Project components** — the building blocks of a "my projects" page:
  `ProjectCard`, the selection toolbar, search and sort controls, the
  name dialog, and `useProjectActions` for the rename, duplicate and
  delete flows behind them (the delete confirmation is `@microbit/ui`'s
  `ConfirmDialog`). Page layout and the grid stay app-side; see the
  "Projects/Page example" story for a composition.

- **Error views** — the full-page fallbacks every app carries.
  `UnexpectedErrorPage` says an unexpected error occurred, links to the
  app's support site, offers a reload, and shows an optional error
  reference (the Sentry event id) so a support request can be matched to
  the report. `NotFoundPage` is the unknown-URL page with a link home.
  Both sit on `ErrorPage`, the shared layout, which apps can use for their
  own cases. `ErrorBoundary` catches render errors below it and renders a
  fallback you supply; its `onError` callback is where the app reports the
  error and can return the reference for the fallback to show. Route-level
  `errorElement`s stay app-side (they need react-router's `useRouteError`)
  and render the same views.

(`<html lang>` needs nothing from this package: `@microbit/ui`'s
`SharedUIProvider` keeps it in step with the locale automatically.)

## Consumption

Like `@microbit/ui`, this package **ships as source** — TypeScript compiled
and style-extracted by the consuming app's build. Set up `@microbit/ui` first
(preset stack, `styled-system` alias, cascade layers — see its
[README](../ui/README.md)), then:

1. Install the package. `@microbit/ui` is a peer dependency, so both must be
   installed; keep them upgraded together. The peer range tracks the
   `@microbit/ui` minor this release was built against — a caret on a `0.x`
   version pins the minor, so each new `@microbit/ui` minor needs a matching
   `@microbit/ui-patterns` release. `react-icons` and `react-intl` are peers
   too, matching `@microbit/ui`'s expectations.
2. Add this package's sources to your Panda `include`, alongside the
   `@microbit/ui` glob:

   ```ts
   include: [
     "./src/**/*.{ts,tsx}",
     "./node_modules/@microbit/ui/src/**/*.{ts,tsx}",
     "./node_modules/@microbit/ui-patterns/src/**/*.{ts,tsx}",
   ],
   ```

   Miss the glob and the components render unstyled: Panda never sees their
   style calls, and there is no error.

3. **Strings**: compile `lang/ui.<locale>.json` into your per-locale catalogs
   exactly as you do `@microbit/ui`'s (message ids are namespaced
   `ui-patterns.`). English needs no catalog — components carry inline
   `defaultMessage`s.

## Development

Stories live in `stories/` here but are rendered by the repo's Storybook
harness, [`apps/storybook`](../../apps/storybook), whose config globs this
package — one harness for the whole family. Run it from the repo root:

```bash
npm run storybook
```

`npm run typecheck -w @microbit/ui-patterns` generates this package's own
`styled-system/` output (from the same base preset) and runs `tsc`;
`npm run test -w @microbit/ui-patterns` runs the vitest suite.

## Releases

Publish a GitHub release with a tag of the form `ui-patterns-vX.Y.Z`
(e.g. `ui-patterns-v0.1.0-alpha.1`). The build workflow routes the release to
this package by the tag prefix and publishes it. This package is versioned
independently of `@microbit/ui`.

## License

[MIT](LICENSE.md) © Micro:bit Educational Foundation and contributors.
