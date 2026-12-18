/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import type {
  SourceFilesModel,
  TranslationStatusModel,
} from "@crowdin/crowdin-api-client";
import fs from "node:fs";
import path from "node:path";
import {
  ConfigError,
  catalogLanguages,
  expandTemplate,
  findLanguage,
  inContextLanguage,
  inCrowdin,
  isApprovedOnly,
  translationPath,
  type ResolvedConfig,
} from "../config.ts";
import { CrowdinProject, describeError, requireToken } from "../crowdin.ts";
import {
  formatApproval,
  formatSummary,
  type ApprovalMode,
  type DownloadSummary,
} from "../summary.ts";
import { parseCrowdinCatalog } from "../formats.ts";
import {
  dropInvalidTranslations,
  formatIssues,
  readCatalog,
  tidyTranslation,
  writeCatalog,
  type Issue,
} from "../messages.ts";

export interface DownloadOptions {
  /** Crowdin language ids; defaults to every configured language. */
  languages?: string[];
  /**
   * Languages to download approved-only for this run although the config
   * includes their unapproved translations, so the diff shows what leaving
   * `includeUnapproved` would change.
   */
  trialApprovedOnly?: string[];
  /** Write a Markdown summary of the download to this file. */
  summary?: string;
}

/**
 * Narrows a catalog's or the config's languages to those asked for on the
 * command line, or returns them all when none were.
 */
const languageFilter = (
  config: ResolvedConfig,
  requested?: string[],
): ((languages: string[]) => string[]) => {
  if (!requested?.length) {
    return (languages) => languages;
  }
  const selected = new Set(
    requested.map((r) => findLanguage(config, r, "--language")),
  );
  return (languages) => languages.filter((l) => selected.has(l));
};

const approvalMode = (
  config: ResolvedConfig,
  trial: string[] | undefined,
): ((language: string) => ApprovalMode) => {
  const trialled = new Set(
    (trial ?? []).map((t) => {
      const language = findLanguage(config, t, "--approved-only");
      if (language === inContextLanguage) {
        throw new ConfigError(
          `--approved-only: ${inContextLanguage} is the in-context pseudo-language and always downloads everything`,
        );
      }
      return language;
    }),
  );
  return (language) =>
    trialled.has(language)
      ? "trial"
      : isApprovedOnly(config, language)
        ? "approved"
        : "all";
};

const writeBytes = (file: string, data: Uint8Array): void => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};

export const runDownload = async (
  config: ResolvedConfig,
  options: DownloadOptions,
): Promise<number> => {
  const select = languageFilter(config, options.languages);
  const mode = approvalMode(config, options.trialApprovedOnly);
  const approvedOnly = (language: string) => mode(language) !== "all";
  const project = await CrowdinProject.connect(config.crowdin, requireToken());
  const { directory } = config.crowdin;
  const dropped: Issue[] = [];
  const written: string[] = [];
  const failed: DownloadSummary["failed"] = [];
  const fail = (file: string, e: unknown) => {
    failed.push({ file, error: describeError(e) });
    console.error(`${file}: ${describeError(e)}`);
  };
  const approval: DownloadSummary["approval"] = [];
  const approvalUnavailable: DownloadSummary["approvalUnavailable"] = [];
  /**
   * Records Crowdin's progress for the languages downloaded from a file.
   * The figures inform the config rather than the download, so a failure
   * is noted and the download goes on.
   */
  const recordApproval = async (
    crowdinPath: string,
    languages: string[],
    progress: () => Promise<TranslationStatusModel.LanguageProgress[]>,
  ) => {
    // The in-context pseudo-language's "translations" are placeholders.
    const counted = languages.filter((l) => l !== inContextLanguage);
    if (!counted.length) {
      return;
    }
    try {
      const byLanguage = new Map(
        (await progress()).map((p) => [p.languageId.toLowerCase(), p]),
      );
      for (const language of counted) {
        const p = byLanguage.get(language.toLowerCase());
        if (p) {
          approval.push({
            file: crowdinPath,
            language,
            mode: mode(language),
            strings: p.phrases,
            words: p.words,
          });
        }
      }
    } catch (e) {
      approvalUnavailable.push({ file: crowdinPath, error: describeError(e) });
      console.warn(`${crowdinPath}: no approval counts: ${describeError(e)}`);
    }
  };

  const downloadOther = async (language: string, crowdinPath: string) => {
    const file = await project.requireFile(crowdinPath);
    const text = await project.downloadTranslation(file, language, {
      approvedOnly: approvedOnly(language),
      skipUntranslated: language !== inContextLanguage,
    });
    return crowdinPath.endsWith(".json") ? (JSON.parse(text) as unknown) : text;
  };

  for (const catalog of config.catalogs.filter(inCrowdin)) {
    const crowdinPath = `${directory}/${catalog.crowdinFile}`;
    let file: SourceFilesModel.File;
    try {
      file = await project.requireFile(crowdinPath);
    } catch (e) {
      // A catalog not yet uploaded should not stop the others downloading.
      fail(crowdinPath, e);
      continue;
    }
    const english = readCatalog(path.resolve(config.root, catalog.source));
    const languages = select(catalogLanguages(config, catalog));
    await recordApproval(crowdinPath, languages, () =>
      project.fileProgress(file),
    );
    for (const language of languages) {
      const relative = translationPath(catalog, language);
      try {
        const text = await project.downloadTranslation(file, language, {
          approvedOnly: approvedOnly(language),
          skipUntranslated: language !== inContextLanguage,
        });
        let messages = parseCrowdinCatalog(
          text,
          catalog.crowdinFormat,
          `${crowdinPath} (${language})`,
        );
        if (catalog.afterDownload) {
          messages = await catalog.afterDownload({
            language,
            messages,
            download: (p) => downloadOther(language, p),
          });
        }
        const tidied = tidyTranslation(english, messages);
        if (language !== inContextLanguage) {
          dropped.push(...dropInvalidTranslations(relative, english, tidied));
        }
        writeCatalog(path.resolve(config.root, relative), tidied);
        written.push(relative);
        console.log(
          `${relative}: ${Object.keys(tidied).length}/${Object.keys(english).length} messages${approvedOnly(language) ? " (approved only)" : ""}`,
        );
      } catch (e) {
        fail(relative, e);
      }
    }
  }

  for (const entry of config.files) {
    const crowdinPath = `${directory}/${entry.crowdinFile}`;
    const fileOptions = (language: string) => ({
      approvedOnly: approvedOnly(language),
      skipUntranslated:
        language !== inContextLanguage && (entry.skipUntranslated ?? false),
    });
    const languages = select(config.languages);
    await recordApproval(crowdinPath, languages, async () =>
      entry.crowdinFile.endsWith("/")
        ? project.directoryProgress(await project.requireDirectory(crowdinPath))
        : project.fileProgress(await project.requireFile(crowdinPath)),
    );
    for (const language of languages) {
      const local = path.resolve(
        config.root,
        expandTemplate(entry.local, language),
      );
      try {
        if (entry.crowdinFile.endsWith("/")) {
          const dir = await project.requireDirectory(crowdinPath);
          const contents = await project.downloadDirectoryTranslation(
            dir,
            language,
            fileOptions(language),
          );
          for (const [name, data] of contents) {
            writeBytes(
              path.join(local, name),
              entry.afterDownload
                ? new TextEncoder().encode(
                    entry.afterDownload(new TextDecoder().decode(data), {
                      name,
                      language,
                    }),
                  )
                : data,
            );
          }
          written.push(path.relative(config.root, local) + "/");
          console.log(
            `${path.relative(config.root, local)}/: ${contents.size} files`,
          );
        } else {
          const file = await project.requireFile(crowdinPath);
          let text = await project.downloadTranslation(
            file,
            language,
            fileOptions(language),
          );
          if (entry.afterDownload) {
            text = entry.afterDownload(text, {
              name: path.posix.basename(entry.crowdinFile),
              language,
            });
          }
          writeBytes(local, new TextEncoder().encode(text));
          written.push(path.relative(config.root, local));
          console.log(path.relative(config.root, local));
        }
      } catch (e) {
        fail(path.relative(config.root, local), e);
      }
    }
  }

  if (dropped.length) {
    console.warn(
      `\nDropped ${dropped.length} translation(s) whose placeholders do not match English; fix them in Crowdin:`,
    );
    console.warn(formatIssues(dropped));
  }
  const approvalTable = formatApproval(approval);
  if (approvalTable.length) {
    console.log(`\nApproval in Crowdin:\n${approvalTable.join("\n")}`);
  }
  if (options.summary) {
    const file = path.resolve(options.summary);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      formatSummary({
        written,
        failed,
        dropped,
        approval,
        approvalUnavailable,
      }),
    );
  }
  if (failed.length) {
    console.error(`${failed.length} download(s) failed`);
    // Exit 2 tells a caller the files that were written are worth keeping;
    // 1 that nothing usable came back.
    return written.length ? 2 : 1;
  }
  return 0;
};
