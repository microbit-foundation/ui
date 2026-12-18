/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
/**
 * The consuming-app preset stacks that the storybook:<stack> npm scripts can
 * apply, so the Storybook can be viewed with an app's Panda config. Each stack
 * mirrors the `presets` array of the app's own panda.config.ts (after the
 * shared base preset, which our config always includes). Paths are relative to
 * this package and assume the app repos — including the private brand ones,
 * and the microbit-org monorepo for classroom and data — are checked out as
 * siblings of this repo, with their node_modules installed (the presets import
 * @pandacss/dev).
 *
 * Imported by panda.config.ts, which loads the named stack's presets, and by
 * .storybook/main.ts for the brand font CSS paths.
 */

export interface PresetStack {
  /** Preset module paths in the app's own panda.config.ts order. */
  presets: string[];
  /**
   * The app's licensed brand @font-face CSS, for stacks whose font tokens
   * name faces the OSS repo cannot ship. Inlined into the preview by the
   * plugin in .storybook/main.ts.
   */
  fontCss?: string;
}

export const STACKS: Record<string, PresetStack> = {
  python: {
    presets: [
      "../../packages/ui/src/dense-preset.ts",
      "../../../python-editor-v3/src/deployment/default/panda-preset.ts",
      "../../../python-editor-v3-microbit/src/panda-preset.ts",
    ],
  },
  createai: {
    presets: [
      "../../../ml-trainer/src/deployment/default/panda-preset.ts",
      "../../../ml-trainer-microbit/src/panda-preset.ts",
    ],
    // GT Walsheim for the `display` font token, reached via Heading's
    // `marketing` variant (the app's connection-flow animations use it).
    fontCss: "../../../ml-trainer-microbit/src/fonts/fonts.css",
  },
  classroom: {
    presets: [
      "../../packages/ui/src/dense-preset.ts",
      "../../../microbit-org/apps/classroom/src/theme/panda-preset.ts",
    ],
    fontCss: "../../../microbit-org/apps/classroom/src/styles/fonts/fonts.css",
  },
  data: {
    presets: ["../../../microbit-org/apps/data/src/theme/panda-preset.ts"],
    fontCss: "../../../microbit-org/apps/data/src/styles/fonts/fonts.css",
  },
};
