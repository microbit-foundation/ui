/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { expect, it } from "vitest";
import { getDefaultLanguageId } from "../src";

const ids = ["en", "fr", "pt-BR", "zh-CN"];

it("matches the browser preference list", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ids,
      requestedLanguages: ["fr-FR", "en"],
    }),
  ).toBe("fr");
});

it("best-fits regional variants", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ids,
      requestedLanguages: ["pt-PT"],
    }),
  ).toBe("pt-BR");
});

it("takes the first preference that matches, even if a later one is closer", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ["en", "es-ES"],
      requestedLanguages: ["en-GB-oxendict", "es"],
    }),
  ).toBe("en");
});

it("matches a bare language to its likely region", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ["en", "pt-BR", "pt-PT"],
      requestedLanguages: ["pt"],
    }),
  ).toBe("pt-BR");
});

it("doesn't match across scripts", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ["en", "zh-TW"],
      requestedLanguages: ["zh-CN"],
    }),
  ).toBe("en");
});

it("prefers the URL hint over browser languages", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ids,
      languageHint: "zh-CN",
      requestedLanguages: ["fr"],
    }),
  ).toBe("zh-CN");
});

it("hint casing is forgiven", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ids,
      languageHint: "zh-cn",
      requestedLanguages: [],
    }),
  ).toBe("zh-CN");
});

it("falls back when nothing matches", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ids,
      requestedLanguages: ["ja", "ko"],
    }),
  ).toBe("en");
});

it("only auto-selects from the candidate set", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ["en", "nl"],
      languageHint: "fr",
      requestedLanguages: ["fr"],
    }),
  ).toBe("en");
});

it("ignores malformed tags rather than throwing", () => {
  expect(
    getDefaultLanguageId({
      autoSelectableIds: ids,
      languageHint: "!!",
      requestedLanguages: ["not a tag", "fr"],
    }),
  ).toBe("fr");
});
