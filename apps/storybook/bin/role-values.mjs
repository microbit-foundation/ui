/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
/**
 * Resolves every colour role to a literal value under each app preset stack,
 * for the Foundations/Roles story's side-by-side table. Storybook loads one
 * stack per run (UI_PRESET_STACK), so the comparison has to be built outside
 * it: run Panda once per stack and read the role variables back out of the
 * generated CSS, once at the root and once inside `[data-surface="dark"]`.
 *
 *   npm run roles -w @microbit/ui-storybook
 *
 * Stacks whose sibling checkouts are missing are skipped. The output carries
 * private brand values, so it is gitignored and never part of a build.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { STACKS } from "../load-extra-presets.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const postcss = createRequire(import.meta.url)("postcss");
const outFile = path.join(root, "generated", "role-values.json");

const labels = {
  "": "Library default",
  python: "python-editor",
  createai: "CreateAI",
  classroom: "classroom",
  data: "data",
};

const ROLE_PATH =
  /^colors\.(?:(?:fg|surface|fill|border|button|buttonToolbar|closeButton|languageDialog)\.|focusRing$|focusBorder$)/;

// Panda's own naming: each path segment dash-cased, joined with dashes.
const cssVar = (name) =>
  "--" +
  name
    .split(".")
    .map((s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()))
    .join("-");

const roleNames = () => {
  const tokensFile = path.join(root, "styled-system", "tokens", "index.js");
  if (!existsSync(tokensFile)) {
    throw new Error("No styled-system yet: run `npm run panda` first.");
  }
  const names = [
    ...readFileSync(tokensFile, "utf8").matchAll(/"(colors\.[^"]+)":/g),
  ]
    .map((m) => m[1])
    .filter((n) => ROLE_PATH.test(n));
  return [...new Set(names)].map((n) => n.slice("colors.".length));
};

const isRootSelector = (sel) => /:root|:host/.test(sel);
const DARK = '[data-surface="dark"]';

const readVars = (css) => {
  const rootVars = new Map();
  const darkVars = new Map();
  postcss.parse(css).walkRules((rule) => {
    for (let p = rule.parent; p && p.type !== "root"; p = p.parent) {
      if (p.type === "atrule" && p.name !== "layer") return;
    }
    const target = rule.selector.includes(DARK)
      ? darkVars
      : isRootSelector(rule.selector)
        ? rootVars
        : undefined;
    if (!target) return;
    rule.walkDecls(/^--colors-/, (d) => target.set(d.prop, d.value));
  });
  return { rootVars, darkVars };
};

const KEYWORDS = { white: "#ffffff", black: "#000000" };

const resolver = (defs) => {
  const resolve = (value, depth = 0) =>
    depth > 30
      ? value
      : value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (m, name) =>
          defs.has(name) ? resolve(defs.get(name), depth + 1) : m,
        );
  return (value) =>
    resolve(value)
      .trim()
      .replace(/^(white|black)$/i, (k) => KEYWORDS[k.toLowerCase()])
      .replace(/^#[0-9a-f]{3,8}$/i, (h) => h.toLowerCase());
};

const valuesFor = (stack, names) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "role-values-"));
  const file = path.join(dir, "out.css");
  const env = { ...process.env };
  if (stack) env.UI_PRESET_STACK = stack;
  else delete env.UI_PRESET_STACK;
  try {
    execFileSync("npx", ["panda", "cssgen", "--outfile", file], {
      cwd: root,
      env,
      stdio: "ignore",
    });
    const { rootVars, darkVars } = readVars(readFileSync(file, "utf8"));
    const light = resolver(rootVars);
    const dark = resolver(new Map([...rootVars, ...darkVars]));
    const values = {};
    for (const name of names) {
      const v = cssVar(`colors.${name}`);
      if (!rootVars.has(v)) {
        throw new Error(`${labels[stack]}: no ${v} for colors.${name}`);
      }
      const base = light(rootVars.get(v));
      const onDark = darkVars.has(v) ? dark(darkVars.get(v)) : undefined;
      values[name] = onDark && onDark !== base ? { base, onDark } : { base };
    }
    return { values, defined: [...rootVars.keys()] };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

// Variables a preset defines in the role namespaces, or under the names the
// roles replaced, that the library does not: an override Panda accepted and
// nothing reads. A checkout on a pre-role-token branch shows up here, and its
// column would otherwise look like the library default.
const SUSPECT =
  /^--colors-(?:fg|surface|fill|border|button|close-button|language|focus|status-bar|heading-accent|toast|control-checked)-/;

const names = roleNames();
const stacks = [];
const missing = [];
let libraryVars;
for (const id of ["", ...Object.keys(STACKS)]) {
  const presets = id ? STACKS[id].presets : [];
  if (!presets.every((p) => existsSync(path.resolve(root, p)))) {
    missing.push(labels[id] ?? id);
    continue;
  }
  process.stdout.write(`${labels[id] ?? id}… `);
  const { values, defined } = valuesFor(id, names);
  libraryVars ??= new Set(defined);
  const unread = defined.filter((v) => SUSPECT.test(v) && !libraryVars.has(v));
  stacks.push({ id, label: labels[id] ?? id, values, unread });
}
process.stdout.write("\n");
for (const { label, unread } of stacks) {
  if (unread.length) {
    console.warn(
      `${label}: overrides nothing reads (${unread.join(", ")}). Is its checkout on a branch that uses the role names?`,
    );
  }
}

mkdirSync(path.dirname(outFile), { recursive: true });
writeFileSync(
  outFile,
  JSON.stringify(
    { generatedAt: new Date().toISOString(), roles: names, stacks, missing },
    null,
    2,
  ) + "\n",
);
console.log(
  `${names.length} roles × ${stacks.length} stacks → ${path.relative(process.cwd(), outFile)}` +
    (missing.length
      ? ` (skipped, not checked out: ${missing.join(", ")})`
      : ""),
);
