/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */

const parse = (tag: string): Intl.Locale | undefined => {
  try {
    return new Intl.Locale(tag);
  } catch {
    return undefined;
  }
};

/**
 * Generic language codes that browsers send for a language we list by a
 * more specific code. `no` (Norwegian) is written as Bokmål, `nb`, by
 * default.
 */
const languageAliases: Record<string, string> = { no: "nb" };

/**
 * Finds the language in `languageIds` for a single language tag, such as
 * one of `navigator.languages` or a page translator's target language.
 *
 * In order of preference:
 *
 * 1. The same tag, ignoring case.
 * 2. Of our variants of the same language in the same script, the one for
 *    the tag's likely region: `pt` is most likely Brazil, so `pt-BR`.
 * 3. Of those, the plain language: `en-GB` matches `en`.
 * 4. Of those, our only one: `pt-PT` matches `pt-BR` when that's all we
 *    have.
 *
 * Different scripts never match, so `zh-CN` (Simplified Chinese) doesn't
 * match `zh-TW` (Traditional). Generic Norwegian, `no`, counts as `nb`.
 */
export const matchLanguage = <T extends string>(
  tag: string,
  languageIds: readonly T[],
): T | undefined => {
  const requested = parse(tag);
  if (!requested) {
    return undefined;
  }
  const exact = languageIds.find(
    (id) => id.toLowerCase() === tag.toLowerCase(),
  );
  if (exact) {
    return exact;
  }
  const likely = requested.maximize();
  const language = languageAliases[requested.language] ?? requested.language;
  const candidates = languageIds.filter((id) => {
    const locale = parse(id);
    return (
      locale?.language === language &&
      locale.maximize().script === likely.script
    );
  });
  return (
    candidates.find((id) => parse(id)?.maximize().region === likely.region) ??
    candidates.find((id) => !id.includes("-")) ??
    (candidates.length === 1 ? candidates[0] : undefined)
  );
};
