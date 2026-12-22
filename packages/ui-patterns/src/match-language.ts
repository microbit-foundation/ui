/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { match } from "@formatjs/intl-localematcher";

// match() returns its default verbatim when nothing matches so a sentinel
// lets us distinguish no-match from a real match of the default language.
// Must be a valid tag or match throws.
export const noMatch = "und";

export const isValidLanguageId = (langId: string): boolean => {
  try {
    Intl.getCanonicalLocales(langId);
    return true;
  } catch {
    return false;
  }
};

/**
 * Finds the language in `languageIds` for a single language tag, such as a
 * page translator's target language, using `@formatjs/intl-localematcher`'s
 * best fit (CLDR's language matching, as ICU does it).
 *
 * `en-GB` matches `en`, `pt` matches `pt-BR`, and `zh-CN` (Simplified
 * Chinese) doesn't match `zh-TW` (Traditional).
 */
export const matchLanguage = <T extends string>(
  tag: string,
  languageIds: readonly T[],
): T | undefined => {
  if (!isValidLanguageId(tag)) {
    return undefined;
  }
  const matched = match([tag], [...languageIds], noMatch);
  return matched === noMatch ? undefined : (matched as T);
};
