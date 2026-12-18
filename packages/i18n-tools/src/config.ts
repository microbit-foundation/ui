/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type {
  CatalogConfig,
  Config,
  CrowdinConfig,
  CrowdinFormat,
  FileConfig,
} from "./index.ts";
import { crowdinFormats } from "./formats.ts";

export interface ResolvedCatalog {
  source: string;
  crowdinFile: string;
  crowdinFormat: CrowdinFormat;
  translations: string;
  out?: string;
  packages: string[];
  local: string[];
  languages?: string[];
  afterDownload?: CatalogConfig["afterDownload"];
}

export interface ResolvedConfig {
  /** The directory holding the config file; all paths are relative to it. */
  root: string;
  crowdin: CrowdinConfig;
  languages: string[];
  includeUnapproved: string[];
  catalogs: ResolvedCatalog[];
  files: FileConfig[];
}

export const configFileNames = ["i18n.config.mjs", "i18n.config.js"];

/**
 * Crowdin's in-context pseudo-language. Every string is "translated" to a
 * placeholder the in-context editor keys on, so nothing may be skipped on
 * download and the placeholders cannot be checked against English.
 */
export const inContextLanguage = "lol";

export class ConfigError extends Error {}

const findConfigFile = (root: string, explicit?: string): string => {
  if (explicit) {
    const file = path.resolve(root, explicit);
    if (!fs.existsSync(file)) {
      throw new ConfigError(`No config file at ${file}`);
    }
    return file;
  }
  for (const name of configFileNames) {
    const file = path.join(root, name);
    if (fs.existsSync(file)) {
      return file;
    }
  }
  throw new ConfigError(
    `No ${configFileNames.join(" or ")} in ${root}. Run from the repo root or pass --config.`,
  );
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === "string");

/**
 * A path template must use a placeholder this tool expands, and only those:
 * a `{Lang}` or `{locale}` would otherwise become a literal directory name.
 */
const checkTemplate = (template: string, what: string): void => {
  const placeholders = template.match(/\{[^}]*\}/g) ?? [];
  const known = ["{lang}", "{lang:lower}"];
  const unknown = placeholders.find((p) => !known.includes(p));
  if (unknown) {
    throw new ConfigError(
      `${what} contains ${unknown}; the placeholders are {lang} and {lang:lower}`,
    );
  }
  if (!placeholders.some((p) => known.includes(p))) {
    throw new ConfigError(`${what} must contain {lang} or {lang:lower}`);
  }
};

export const resolveCatalog = (catalog: CatalogConfig): ResolvedCatalog => {
  if (typeof catalog.source !== "string") {
    throw new ConfigError("Each catalog needs a `source` path");
  }
  let translations = catalog.translations;
  if (!translations) {
    if (!catalog.source.endsWith(".en.json")) {
      throw new ConfigError(
        `Catalog ${catalog.source}: pass \`translations\` when the source is not named *.en.json`,
      );
    }
    translations = catalog.source.replace(/\.en\.json$/, ".{lang}.json");
  }
  checkTemplate(translations, `Catalog ${catalog.source}: \`translations\``);
  const local = catalog.local ?? [];
  if (local.some((l) => l.toLowerCase() === "en")) {
    throw new ConfigError(
      `Catalog ${catalog.source}: \`en\` is the source and cannot be a local locale`,
    );
  }
  const crowdinFormat = catalog.crowdinFormat ?? "react-intl";
  if (!crowdinFormats.includes(crowdinFormat)) {
    throw new ConfigError(
      `Catalog ${catalog.source}: \`crowdinFormat\` must be one of ${crowdinFormats.join(", ")}`,
    );
  }
  return {
    source: catalog.source,
    crowdinFile: catalog.crowdinFile ?? path.basename(catalog.source),
    crowdinFormat,
    translations,
    out: catalog.out,
    packages: catalog.packages ?? [],
    local,
    languages: catalog.languages,
    afterDownload: catalog.afterDownload,
  };
};

export const resolveConfig = (
  config: unknown,
  root: string,
): ResolvedConfig => {
  if (!isRecord(config)) {
    throw new ConfigError("The config's default export must be an object");
  }
  const crowdin = config.crowdin;
  if (
    !isRecord(crowdin) ||
    (typeof crowdin.project !== "string" &&
      typeof crowdin.project !== "number") ||
    typeof crowdin.directory !== "string"
  ) {
    throw new ConfigError(
      "`crowdin` needs a `project` (identifier or id) and a `directory`",
    );
  }
  if (!isStringArray(config.languages)) {
    throw new ConfigError(
      "`languages` must be an array of Crowdin language ids",
    );
  }
  if (config.languages.some((l) => l.toLowerCase() === "en")) {
    throw new ConfigError("`languages` lists translations; leave out `en`");
  }
  const catalogs = (config.catalogs ?? []) as CatalogConfig[];
  const files = (config.files ?? []) as FileConfig[];
  for (const file of files) {
    if (
      typeof file.crowdinFile !== "string" ||
      typeof file.local !== "string"
    ) {
      throw new ConfigError("Each file needs `crowdinFile` and `local` paths");
    }
    checkTemplate(file.local, `File ${file.crowdinFile}: \`local\``);
    if (file.source !== undefined && typeof file.source !== "string") {
      throw new ConfigError(
        `File ${file.crowdinFile}: \`source\` must be a path`,
      );
    }
    for (const hook of ["beforeUpload", "afterDownload"] as const) {
      if (file[hook] !== undefined && typeof file[hook] !== "function") {
        throw new ConfigError(
          `File ${file.crowdinFile}: \`${hook}\` must be a function`,
        );
      }
    }
  }
  const resolved: ResolvedConfig = {
    root,
    crowdin: crowdin as unknown as CrowdinConfig,
    languages: config.languages,
    includeUnapproved: [],
    catalogs: catalogs.map(resolveCatalog),
    files,
  };
  const includeUnapproved = config.includeUnapproved ?? [];
  if (!isStringArray(includeUnapproved)) {
    throw new ConfigError(
      "`includeUnapproved` must be an array of Crowdin language ids",
    );
  }
  resolved.includeUnapproved = includeUnapproved.map((l) =>
    findLanguage(resolved, l, "`includeUnapproved`"),
  );
  return resolved;
};

export const loadConfig = async (
  root: string,
  explicit?: string,
): Promise<ResolvedConfig> => {
  const file = findConfigFile(root, explicit);
  const module = (await import(pathToFileURL(file).href)) as {
    default?: Config;
  };
  return resolveConfig(module.default, path.dirname(file));
};

/**
 * Expands `{lang}` (the language id in Crowdin's canonical BCP 47 casing, e.g.
 * `pt-BR`) and `{lang:lower}` (lowercased, for the few places that keep the
 * old convention) in a path template.
 */
export const expandTemplate = (template: string, language: string): string =>
  template
    .replaceAll("{lang:lower}", language.toLowerCase())
    .replaceAll("{lang}", language);

export const translationPath = (
  catalog: ResolvedCatalog,
  language: string,
): string => expandTemplate(catalog.translations, language);

/** The Crowdin languages downloaded for a catalog. */
export const catalogLanguages = (
  config: ResolvedConfig,
  catalog: ResolvedCatalog,
): string[] => catalog.languages ?? config.languages;

/**
 * Every Crowdin language any catalog downloads: the config's list plus any
 * a catalog adds in its own.
 */
export const configuredLanguages = (config: ResolvedConfig): string[] => [
  ...new Set([
    ...config.languages,
    ...config.catalogs.flatMap((c) => c.languages ?? []),
  ]),
];

/**
 * A configured language by id, ignoring case, in the config's casing.
 * `where` names what asked for it, for the error if it is not configured.
 */
export const findLanguage = (
  config: ResolvedConfig,
  language: string,
  where: string,
): string => {
  const all = configuredLanguages(config);
  const match = all.find((l) => l.toLowerCase() === language.toLowerCase());
  if (!match) {
    throw new ConfigError(
      `${where}: ${language} is not a configured language (${all.join(", ")})`,
    );
  }
  return match;
};

/**
 * Whether a language downloads only approved translations: every language
 * but those in `includeUnapproved` and the in-context pseudo-language.
 */
export const isApprovedOnly = (
  config: ResolvedConfig,
  language: string,
): boolean =>
  language !== inContextLanguage &&
  !config.includeUnapproved.includes(language);

/** Whether the catalog has a file in Crowdin at all. */
export const inCrowdin = (catalog: ResolvedCatalog): boolean =>
  catalog.languages === undefined || catalog.languages.length > 0;

/**
 * Every locale a catalog is compiled for: English, the hand-maintained
 * locales, then the Crowdin languages.
 */
export const catalogLocales = (
  config: ResolvedConfig,
  catalog: ResolvedCatalog,
): string[] => ["en", ...catalog.local, ...catalogLanguages(config, catalog)];

/**
 * Languages found on disk for a catalog that the config doesn't know about:
 * a language removed from the config, or one the app never listed.
 */
export const strayTranslationFiles = (
  config: ResolvedConfig,
  catalog: ResolvedCatalog,
): string[] => {
  const template = path.resolve(config.root, catalog.translations);
  const dir = path.dirname(template);
  if (!fs.existsSync(dir)) {
    return [];
  }
  const pattern = new RegExp(
    "^" +
      path
        .basename(template)
        .replace(/[.*+?^${}()|[\]\\]/g, (c) =>
          c === "{" || c === "}" ? c : `\\${c}`,
        )
        .replace(/\{lang(:lower)?\}/g, "([A-Za-z0-9-]+)") +
      "$",
  );
  const known = new Set(
    catalogLocales(config, catalog).map((l) => l.toLowerCase()),
  );
  return fs
    .readdirSync(dir)
    .filter((name) => {
      const match = pattern.exec(name);
      return match !== null && !known.has(match[1].toLowerCase());
    })
    .map((name) => path.relative(config.root, path.join(dir, name)));
};
