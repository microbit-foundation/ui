/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { expect, it } from "vitest";
import { matchLanguage } from "../src";

const ids = ["en", "en-US", "es-ES", "fr", "pt-BR", "zh-TW"];

it("matches the same tag, ignoring case", () => {
  expect(matchLanguage("zh-TW", ids)).toBe("zh-TW");
  expect(matchLanguage("pt-br", ids)).toBe("pt-BR");
  expect(matchLanguage("en-US", ids)).toBe("en-US");
});

it("matches a regional variant to the plain language", () => {
  expect(matchLanguage("en-GB", ids)).toBe("en");
  expect(matchLanguage("en-GB-oxendict", ids)).toBe("en");
  expect(matchLanguage("fr-CA", ids)).toBe("fr");
});

it("matches a bare language to its likely region", () => {
  expect(matchLanguage("pt", ["pt-BR", "pt-PT"])).toBe("pt-BR");
  expect(matchLanguage("es", ids)).toBe("es-ES");
});

it("matches our only variant of the language", () => {
  expect(matchLanguage("pt-PT", ids)).toBe("pt-BR");
  expect(matchLanguage("es-MX", ids)).toBe("es-ES");
});

it("doesn't match across scripts", () => {
  expect(matchLanguage("zh-CN", ids)).toBeUndefined();
});

it("matches generic Norwegian to Bokmål", () => {
  expect(matchLanguage("no", ["en", "nb", "nn-NO"])).toBe("nb");
  expect(matchLanguage("nn", ["en", "nb", "nn-NO"])).toBe("nn-NO");
});

it("doesn't match a language we don't have, or a malformed tag", () => {
  expect(matchLanguage("de", ids)).toBeUndefined();
  expect(matchLanguage("not a tag", ids)).toBeUndefined();
});
