# AI agent notes

- **Read `docs/hints.md` before component or styling work** — Panda
  extraction rules, cascade/recipe traps and RAC behaviours that fail
  silently. `packages/ui/README.md` holds the consumption setup and the
  CSS-variable contract (token names are API).
- Storybook is the dev harness: `npm run storybook`; CI is `npm run ci`
  (typecheck + lint + tests + build-storybook). Every story is also a
  test (`npm test -w @microbit/ui-storybook`, headless Chromium and
  Firefox): it must render, pass its play function and have no axe
  violations (colour contrast is review-only for now; see `preview.tsx`).
  Opt a story out of a rule with `parameters.a11y.config.rules`, not by
  disabling the test.
- **Page translators crash React on bare text** that is conditional or comes
  after a sibling that can be inserted or removed. Wrap such `children` or
  ReactNode props in `TextWrap` (`as="div"` for block content); the
  `microbit/translation-safe-text` lint rule reports them. Test the
  component's toggling states with `renderTranslated` from
  `packages/ui/tests/simulate-translation.ts`, in its own test file.
- Run `npm run format` (Prettier) after making changes.
- New files take a copyright header with the current year (2026):
  `(c) 2026, Micro:bit Educational Foundation and contributors` +
  `SPDX-License-Identifier: MIT` — copy from an existing file.
