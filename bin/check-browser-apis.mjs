/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 *
 * Reports built-ins our packages and their dependencies use that are newer
 * than the oldest browsers the apps support. react-aria builds for "baseline
 * widely available", well past our floor, so any minor release can add one,
 * and the story tests only run current browsers.
 *
 * Bundles the packages as an app would, so only code that survives
 * tree-shaking counts, then looks up what is left in MDN's compatibility data.
 * Matching is by name, without types. It can't see DOM behaviour, options,
 * properties or CSS, and an instance method is only reported when no
 * interface had a method of that name at the floor.
 */
import bcd from "@mdn/browser-compat-data" with { type: "json" };
import { parse } from "acorn";
import { ancestor, full } from "acorn-walk";
import path from "node:path";
import { build } from "vite";

// Keep in sync with BUILD_TARGETS in the apps' vite.config.ts.
const FLOOR = {
  chrome: 90,
  edge: 90,
  firefox: 88,
  safari: 14.1,
  safari_ios: 14.5,
};

// Covered by packages/ui/src/polyfills.ts.
const POLYFILLED = new Set(["AbortSignal.timeout"]);

/**
 * Uses that are safe without a polyfill. `in` is part of the module's path, so
 * that a use elsewhere is still reported.
 */
const ALLOWED = [
  // Only called where supported.
  { api: ".checkVisibility", in: "react-aria/dist/private/utils/" },
  { api: ".getTextInfo", in: "react-aria/dist/private/i18n/utils.mjs" },
  { api: ".formatRange", in: "NumberFormatter.mjs" },
  { api: ".formatRangeToParts", in: "NumberFormatter.mjs" },
  { api: ".startViewTransition", in: "packages/ui/src/Toast.tsx" },
  { api: ".createPolicy", in: "swiper/shared/utils.mjs" },
  { api: ".createHTML", in: "swiper/shared/utils.mjs" },
  { api: "reportError", in: "react-dom/" },
  // Not the built-in: the library's own method of the same name.
  { api: ".formatRange", in: "slider/useSliderState.mjs" },
  { api: ".commit", in: "react-aria/dist/private/collections/" },
  { api: ".commit", in: "combobox/useComboBox.mjs" },
  { api: ".subscribe", in: "collections/CollectionBuilder.mjs" },
  { api: ".subscribe", in: "toast/useToastState.mjs" },
  { api: ".subscribe", in: "packages/ui/src/Toast.tsx" },
  { api: ".fallback", in: "packages/ui-patterns/src/ErrorBoundary.tsx" },
  { api: ".destroy", in: "swiper/" },
  { api: ".use", in: "swiper/shared/swiper-core.mjs" },
  { api: ".toArray", in: "swiper/swiper-react.mjs" },
];

const root = path.resolve(import.meta.dirname, "..");
const ENTRY = "virtual:entry";
const ENTRY_SOURCE = `
  export * as ui from "@microbit/ui";
  export * as patterns from "@microbit/ui-patterns";
  export * as carousel from "@microbit/ui-carousel";
  export * as codeView from "${root}/packages/ui-code-view/src/index.tsx";
  // Used directly by the apps, and not by anything above.
  export { Tab, TabList, TabPanel, TabPanels, Tabs } from "react-aria-components";
`;

/** The code of each bundled module after tree-shaking, by path from the root. */
const bundle = async () => {
  const { output } = await build({
    root,
    configFile: false,
    logLevel: "error",
    resolve: {
      alias: {
        "styled-system": path.join(root, "packages/ui/styled-system"),
      },
    },
    plugins: [
      {
        name: "entry",
        resolveId: (id) => (id === ENTRY ? id : undefined),
        load: (id) => (id === ENTRY ? ENTRY_SOURCE : undefined),
      },
    ],
    build: {
      write: false,
      minify: false,
      rollupOptions: { input: ENTRY, preserveEntrySignatures: "strict" },
    },
  });
  return output
    .flatMap((chunk) => Object.entries(chunk.modules ?? {}))
    .filter(([, { code }]) => code)
    .map(([id, { code }]) => [path.relative(root, id), code]);
};

/** Whether these browser versions all have a feature, given its BCD entry. */
const isSupported = ({ __compat }, versions) =>
  Object.entries(versions).every(([browser, version]) =>
    [__compat.support[browser]].flat().some(
      (s) =>
        s?.version_added &&
        // A partial implementation is usually superseded, not removed.
        (!s.version_removed || s.partial_implementation) &&
        !s.flags &&
        !s.prefix &&
        !s.alternative_name &&
        parseFloat(s.version_added.replace("≤", "")) <= version,
    ),
  );

// Something a current browser still lacks isn't worth reporting: dependencies
// have to detect it for their own sake.
const current = Object.fromEntries(
  Object.keys(FLOOR).map((browser) => [
    browser,
    Math.max(
      ...Object.entries(bcd.browsers[browser].releases)
        .filter(([, { status }]) => status === "current")
        .map(([version]) => parseFloat(version)),
    ),
  ]),
);
const isTooNew = (feature) =>
  isSupported(feature, current) && !isSupported(feature, FLOOR);

// Names of the globals, statics ("AbortSignal.timeout") and instance methods
// (".at") that are too new.
const tooNew = new Set();
const instanceMembers = new Map();
const { Intl, ...builtins } = bcd.javascript.builtins;
for (const [group, prefix] of [
  [bcd.api, ""],
  [builtins, ""],
  [Intl, "Intl."],
]) {
  for (const [name, feature] of Object.entries(group)) {
    if (!feature.__compat) continue;
    if (isTooNew(feature)) tooNew.add(prefix + name);
    for (const [key, memberFeature] of Object.entries(feature)) {
      if (!memberFeature.__compat) continue;
      const member = key.replace(/_static$/, "");
      // builtins don't mark statics, so each of their members counts as both.
      if (isTooNew(memberFeature)) tooNew.add(`${prefix}${name}.${member}`);
      if (!key.endsWith("_static")) {
        instanceMembers.set(member, [
          ...(instanceMembers.get(member) ?? []),
          memberFeature,
        ]);
      }
    }
  }
}
for (const [member, features] of instanceMembers) {
  if (
    features.some(isTooNew) &&
    !features.some((feature) => isSupported(feature, FLOOR))
  ) {
    tooNew.add(`.${member}`);
  }
}

const GLOBAL_OBJECTS = new Set(["window", "globalThis", "self"]);

/** The too-new APIs a module uses. */
const findUses = (code) => {
  const ast = parse(code, { ecmaVersion: "latest", sourceType: "module" });
  const declared = new Set();
  full(ast, (node, _state, type) => {
    if (type === "VariablePattern") declared.add(node.name);
    if (/^(Function|Class)/.test(node.type) && node.id) {
      declared.add(node.id.name);
    }
    if (/^Import.*Specifier$/.test(node.type)) declared.add(node.local.name);
  });
  const uses = new Set();
  const use = (name) => {
    if (tooNew.has(name) && !POLYFILLED.has(name)) uses.add(name);
  };
  ancestor(ast, {
    Identifier(node, _state, ancestors) {
      const parent = ancestors.at(-2);
      // `typeof X` is how optional globals are detected.
      if (parent?.operator === "typeof") return;
      if (!declared.has(node.name)) use(node.name);
    },
    MemberExpression(node, _state, ancestors) {
      if (node.computed) return;
      const { object, property } = node;
      const isGlobal =
        object.type === "Identifier" && !declared.has(object.name);
      const parent = ancestors.at(-2);
      const isCall =
        parent?.type === "CallExpression" &&
        parent.callee === node &&
        !parent.optional;
      if (isGlobal && GLOBAL_OBJECTS.has(object.name)) {
        if (isCall || parent?.type === "NewExpression") use(property.name);
      } else if (isGlobal && tooNew.has(`${object.name}.${property.name}`)) {
        use(`${object.name}.${property.name}`);
      } else if (isCall && !(isGlobal && bcd.api[object.name])) {
        use(`.${property.name}`);
      }
    },
  });
  return uses;
};

const unusedEntries = new Set(ALLOWED);
const problems = new Map();
for (const [file, code] of await bundle()) {
  for (const api of findUses(code)) {
    const entry = ALLOWED.find((a) => a.api === api && file.includes(a.in));
    if (entry) {
      unusedEntries.delete(entry);
    } else {
      problems.set(api, [...(problems.get(api) ?? []), file]);
    }
  }
}

for (const [api, files] of problems) {
  console.error(`${api}\n${files.map((f) => `    ${f}\n`).join("")}`);
}
if (problems.size) {
  console.error(
    "These are newer than the oldest browsers the apps support. Polyfill them in\n" +
      "packages/ui/src/polyfills.ts, or if every use is safe without, add them to\n" +
      "ALLOWED in bin/check-browser-apis.mjs.",
  );
}
for (const { api, in: where } of unusedEntries) {
  console.error(
    `${api} in ${where} is no longer used: remove it from ALLOWED.`,
  );
}
process.exitCode = problems.size || unusedEntries.size ? 1 : 0;
