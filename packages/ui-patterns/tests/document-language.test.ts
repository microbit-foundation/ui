/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { afterEach, expect, it } from "vitest";
import { initDocumentLanguage, preventTranslationInTab } from "../src";

const uiLanguageIds = ["en", "fr"];

const notranslateMeta = () =>
  document.head.querySelector('meta[name="google"][content="notranslate"]');

afterEach(() => {
  document.documentElement.lang = "";
  document.documentElement.removeAttribute("translate");
  notranslateMeta()?.remove();
  sessionStorage.clear();
});

it("sets the document language", () => {
  initDocumentLanguage("fr", uiLanguageIds);
  expect(document.documentElement.lang).toBe("fr");
  expect(document.documentElement.hasAttribute("translate")).toBe(false);
  expect(notranslateMeta()).toBeNull();
});

it("uses English for a language the UI isn't translated into", () => {
  initDocumentLanguage("de", uiLanguageIds);
  expect(document.documentElement.lang).toBe("en");
});

it("stops translation in a tab switched to our translation", () => {
  preventTranslationInTab("fr");
  initDocumentLanguage("fr", uiLanguageIds);
  expect(notranslateMeta()).not.toBeNull();
  expect(document.documentElement.getAttribute("translate")).toBe("no");
});

it("allows translation once the tab is in another language", () => {
  preventTranslationInTab("fr");
  initDocumentLanguage("en", uiLanguageIds);
  expect(notranslateMeta()).toBeNull();
  expect(document.documentElement.hasAttribute("translate")).toBe(false);
});
