/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */

const preventTranslationKey = "microbit.preventTranslation";

const sessionStorageIfPossible = (): Storage | undefined => {
  try {
    return window.sessionStorage;
  } catch {
    // SecurityError when storage is blocked.
    return undefined;
  }
};

/**
 * Records that the user switched this tab to our translation of
 * `languageId`, so `initDocumentLanguage` stops Google Translate there.
 *
 * Once a page in a tab has been translated, Chrome keeps translating that
 * tab's later page loads, even when they're already in the user's language.
 * Session storage is per tab, as that is, and ends with the tab.
 */
export const preventTranslationInTab = (languageId: string): void => {
  try {
    sessionStorageIfPossible()?.setItem(preventTranslationKey, languageId);
  } catch {
    // Storage full or blocked: Google may translate again, nothing worse.
  }
};

/**
 * Sets `<html lang>` to the language the app is about to render in, and
 * asks Google not to translate the page if the user switched to it from
 * `TranslationOfferDialog` in this tab.
 *
 * That's `<meta name="google" content="notranslate">`: Chrome ignores
 * `translate="no"` on `<html>` when it's carrying a translation over from
 * the tab's last page. The attribute is set too, for other translators.
 *
 * Chrome decides whether to translate a page before the app has rendered,
 * from `<html lang>` among other things, so call this from a script in the
 * document's `<head>`, before anything else. Later, `SharedUIProvider`
 * keeps `lang` in step with the app's locale.
 */
export const initDocumentLanguage = (languageId: string): void => {
  const root = document.documentElement;
  root.lang = languageId;
  let prevented: string | null | undefined;
  try {
    prevented = sessionStorageIfPossible()?.getItem(preventTranslationKey);
  } catch {
    prevented = undefined;
  }
  if (prevented === languageId) {
    root.setAttribute("translate", "no");
    const meta = document.createElement("meta");
    meta.name = "google";
    meta.content = "notranslate";
    document.head.appendChild(meta);
  }
};
