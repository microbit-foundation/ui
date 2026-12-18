/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ConfigError,
  catalogLanguages,
  catalogLocales,
  inCrowdin,
  expandTemplate,
  isApprovedOnly,
  resolveConfig,
  strayTranslationFiles,
} from "../src/config.ts";

const base = {
  crowdin: { project: "microbitorg", branch: "new", directory: "apps/x" },
  languages: ["fr", "pt-BR"],
};

describe("resolveConfig", () => {
  it("fills catalog defaults from the source path", () => {
    const config = resolveConfig(
      { ...base, catalogs: [{ source: "lang/ui.en.json", local: ["en-US"] }] },
      "/repo",
    );
    expect(config.catalogs[0]).toMatchObject({
      crowdinFile: "ui.en.json",
      crowdinFormat: "react-intl",
      translations: "lang/ui.{lang}.json",
      packages: [],
      local: ["en-US"],
    });
    expect(catalogLocales(config, config.catalogs[0])).toEqual([
      "en",
      "en-US",
      "fr",
      "pt-BR",
    ]);
  });

  it("rejects an unknown Crowdin format", () => {
    expect(() =>
      resolveConfig(
        {
          ...base,
          catalogs: [{ source: "lang/ui.en.json", crowdinFormat: "i18next" }],
        },
        "/repo",
      ),
    ).toThrow(/crowdinFormat/);
  });

  it("lets a catalog override the languages or opt out of Crowdin", () => {
    const config = resolveConfig(
      {
        ...base,
        catalogs: [
          { source: "lang/a.en.json", languages: ["fr"] },
          { source: "lang/b.en.json", languages: [], local: ["cy"] },
        ],
      },
      "/repo",
    );
    expect(catalogLanguages(config, config.catalogs[0])).toEqual(["fr"]);
    expect(inCrowdin(config.catalogs[0])).toBe(true);
    expect(catalogLocales(config, config.catalogs[1])).toEqual(["en", "cy"]);
    expect(inCrowdin(config.catalogs[1])).toBe(false);
  });

  it("rejects en as a language and unusable sources", () => {
    expect(() =>
      resolveConfig({ ...base, languages: ["en", "fr"] }, "/"),
    ).toThrow(ConfigError);
    expect(() =>
      resolveConfig(
        { ...base, catalogs: [{ source: "lang/strings.json" }] },
        "/",
      ),
    ).toThrow(/translations/);
    expect(() => resolveConfig({ languages: [] }, "/")).toThrow(/crowdin/);
  });

  it("rejects file hooks that are not functions", () => {
    expect(() =>
      resolveConfig(
        {
          crowdin: { project: 1, directory: "x" },
          languages: ["fr"],
          files: [
            {
              crowdinFile: "docs/",
              local: "docs/{lang}/",
              afterDownload: "no",
            },
          ],
        },
        "/repo",
      ),
    ).toThrow(/afterDownload.*must be a function/);
  });

  it("rejects templates with unknown placeholders", () => {
    expect(() =>
      resolveConfig(
        {
          ...base,
          files: [{ crowdinFile: "x.json", local: "_locales/{Lang}/x.json" }],
        },
        "/",
      ),
    ).toThrow(/\{Lang\}/);
    expect(() =>
      resolveConfig(
        {
          ...base,
          catalogs: [
            {
              source: "lang/ui.en.json",
              translations: "lang/ui.{locale}.json",
            },
          ],
        },
        "/",
      ),
    ).toThrow(/\{locale\}/);
    expect(() =>
      resolveConfig(
        {
          ...base,
          files: [{ crowdinFile: "docs/", local: "docs/_locales/{lang}/" }],
        },
        "/",
      ),
    ).not.toThrow();
  });
});

describe("includeUnapproved", () => {
  it("makes every language approved-only by default, bar the in-context one", () => {
    const config = resolveConfig(
      { ...base, languages: ["fr", "pt-BR", "lol"] },
      "/",
    );
    expect(config.includeUnapproved).toEqual([]);
    expect(isApprovedOnly(config, "fr")).toBe(true);
    expect(isApprovedOnly(config, "lol")).toBe(false);
  });

  it("exempts the languages listed, in the config's casing", () => {
    const config = resolveConfig(
      {
        ...base,
        includeUnapproved: ["pt-br", "cy"],
        catalogs: [{ source: "lang/ui.en.json", languages: ["cy"] }],
      },
      "/",
    );
    expect(config.includeUnapproved).toEqual(["pt-BR", "cy"]);
    expect(isApprovedOnly(config, "pt-BR")).toBe(false);
    expect(isApprovedOnly(config, "fr")).toBe(true);
  });

  it("rejects a language the config does not download", () => {
    expect(() =>
      resolveConfig({ ...base, includeUnapproved: ["de"] }, "/"),
    ).toThrow(/includeUnapproved.*de is not a configured language/);
    expect(() =>
      resolveConfig({ ...base, includeUnapproved: "fr" }, "/"),
    ).toThrow(ConfigError);
  });
});

describe("expandTemplate", () => {
  it("keeps Crowdin casing for {lang} and lowercases {lang:lower}", () => {
    expect(expandTemplate("lang/ui.{lang}.json", "pt-BR")).toBe(
      "lang/ui.pt-BR.json",
    );
    expect(expandTemplate("api.{lang:lower}.json", "pt-BR")).toBe(
      "api.pt-br.json",
    );
  });
});

describe("strayTranslationFiles", () => {
  let dir: string;
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("finds translated files for languages the config does not list", () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-"));
    fs.mkdirSync(path.join(dir, "lang"));
    for (const name of [
      "ui.en.json",
      "ui.fr.json",
      "ui.de.json",
      "ui.en-US.json",
      "other.de.json",
    ]) {
      fs.writeFileSync(path.join(dir, "lang", name), "{}");
    }
    const config = resolveConfig(
      { ...base, catalogs: [{ source: "lang/ui.en.json", local: ["en-US"] }] },
      dir,
    );
    expect(strayTranslationFiles(config, config.catalogs[0])).toEqual([
      "lang/ui.de.json",
    ]);
  });
});
