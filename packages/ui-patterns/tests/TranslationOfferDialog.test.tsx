/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { SharedUIProvider } from "@microbit/ui";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntlProvider } from "react-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  initDocumentLanguage,
  KnownLanguageId,
  TranslationOfferDialog,
} from "../src";

const languageIds: KnownLanguageId[] = ["en", "fr", "pt-BR", "zh-TW"];

/**
 * The MutationObserver reports in a microtask, so let it run inside `act`.
 */
const flushObserver = () => act(() => Promise.resolve());

/**
 * Does what Google Translate does to `<html>` when it translates the page.
 */
const translateTo = async (lang: string) => {
  document.documentElement.classList.add("translated-ltr");
  document.documentElement.lang = lang;
  await flushObserver();
};

const stopTranslating = async () => {
  document.documentElement.classList.remove("translated-ltr");
  document.documentElement.lang = "en";
  await flushObserver();
};

afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("translated-ltr");
  document.documentElement.lang = "";
  document.documentElement.removeAttribute("translate");
  sessionStorage.clear();
});

describe("TranslationOfferDialog", () => {
  const renderDialog = (onSwitchLanguage = vi.fn()) => {
    render(
      <IntlProvider locale="en">
        {/* The app sets <html lang> itself; the tests stand in for Google. */}
        <SharedUIProvider setDocumentLang={false}>
          <TranslationOfferDialog
            languageIds={languageIds}
            currentLanguageId="en"
            onSwitchLanguage={onSwitchLanguage}
          />
        </SharedUIProvider>
      </IntlProvider>,
    );
    return onSwitchLanguage;
  };

  it("shows nothing when the page isn't translated", () => {
    renderDialog();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("offers our translation when Google Translate is on", async () => {
    renderDialog();
    await translateTo("pt");
    expect(
      screen.getByRole("heading", {
        name: "This app is available in Portuguese (Brazil)",
      }),
    ).toBeTruthy();
  });

  // Each of these then translates to a language we do have, so they can't
  // pass just because the dialog never appears.
  it("doesn't offer a language we don't have", async () => {
    renderDialog();
    await translateTo("zh-CN");
    expect(screen.queryByRole("dialog")).toBeNull();
    await translateTo("zh-TW");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("doesn't offer the current language", async () => {
    renderDialog();
    await translateTo("en");
    expect(screen.queryByRole("dialog")).toBeNull();
    await translateTo("fr");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("switches language", async () => {
    const onSwitchLanguage = renderDialog();
    await translateTo("fr");
    await userEvent.click(
      screen.getByRole("button", { name: "Switch to French" }),
    );
    expect(onSwitchLanguage).toHaveBeenCalledWith("fr");
  });

  it("stops Google Translate in this tab after switching", async () => {
    renderDialog();
    await translateTo("fr");
    await userEvent.click(
      screen.getByRole("button", { name: "Switch to French" }),
    );
    // What the next page load's <head> script does.
    initDocumentLanguage("fr", ["en", "fr"]);
    expect(document.documentElement.getAttribute("translate")).toBe("no");
  });

  it("closes on Not now", async () => {
    const onSwitchLanguage = renderDialog();
    await translateTo("fr");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(onSwitchLanguage).not.toHaveBeenCalled();
  });

  it("closes when Google Translate is turned off", async () => {
    renderDialog();
    await translateTo("fr");
    expect(screen.getByRole("dialog")).toBeTruthy();
    await stopTranslating();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
