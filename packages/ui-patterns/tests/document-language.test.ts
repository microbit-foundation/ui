/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { afterEach, expect, it } from "vitest";
import { initDocumentLanguage, preventTranslationInTab } from "../src";

afterEach(() => {
  document.documentElement.lang = "";
  document.documentElement.removeAttribute("translate");
  sessionStorage.clear();
});

it("sets the document language", () => {
  initDocumentLanguage("fr");
  expect(document.documentElement.lang).toBe("fr");
  expect(document.documentElement.hasAttribute("translate")).toBe(false);
});

it("stops translation in a tab switched to our translation", () => {
  preventTranslationInTab("fr");
  initDocumentLanguage("fr");
  expect(document.documentElement.getAttribute("translate")).toBe("no");
});

it("allows translation once the tab is in another language", () => {
  preventTranslationInTab("fr");
  initDocumentLanguage("en");
  expect(document.documentElement.hasAttribute("translate")).toBe(false);
});
