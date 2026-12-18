/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import type { Issue } from "./messages.ts";

/**
 * What a language downloads: approved translations only, everything (it is
 * in `includeUnapproved`), or approved only for this run as a trial.
 */
export type ApprovalMode = "approved" | "all" | "trial";

export interface Counts {
  total: number;
  translated: number;
  approved: number;
}

/** Crowdin's progress for one file or directory in one language. */
export interface FileApproval {
  /** The Crowdin path. */
  file: string;
  language: string;
  mode: ApprovalMode;
  strings: Counts;
  words: Counts;
}

export interface LanguageApproval {
  language: string;
  mode: ApprovalMode;
  strings: Counts;
  words: Counts;
}

export interface DownloadSummary {
  /** Files written, relative to the config root. */
  written: string[];
  /** Files that failed, with the error text. */
  failed: { file: string; error: string }[];
  /** Translations left out because their placeholders differ from English. */
  dropped: Issue[];
  approval: FileApproval[];
  /** Crowdin paths whose progress could not be read, with the error text. */
  approvalUnavailable: { file: string; error: string }[];
}

const unapproved = (c: Counts): number =>
  Math.max(0, c.translated - c.approved);

const add = (a: Counts, b: Counts): Counts => ({
  total: a.total + b.total,
  translated: a.translated + b.translated,
  approved: a.approved + b.approved,
});

/** Each language's progress totalled across the repo's files, by language id. */
export const approvalByLanguage = (
  approval: FileApproval[],
): LanguageApproval[] => {
  const zero = { total: 0, translated: 0, approved: 0 };
  const byLanguage = new Map<string, LanguageApproval>();
  for (const a of approval) {
    const sum = byLanguage.get(a.language) ?? {
      language: a.language,
      mode: a.mode,
      strings: zero,
      words: zero,
    };
    byLanguage.set(a.language, {
      ...sum,
      strings: add(sum.strings, a.strings),
      words: add(sum.words, a.words),
    });
  }
  return [...byLanguage.values()].sort((a, b) =>
    a.language.localeCompare(b.language),
  );
};

const modeLabels: Record<ApprovalMode, string> = {
  approved: "approved only",
  all: "everything",
  trial: "approved only (trial)",
};

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

const unapprovedCell = (strings: Counts, words: Counts): string =>
  unapproved(strings)
    ? `${plural(unapproved(strings), "string")}, ${plural(unapproved(words), "word")}`
    : "0";

/**
 * A Markdown table of each language's approval, and the languages in
 * `includeUnapproved` with nothing left unapproved, which can leave it.
 * Shared by the summary and the log.
 */
export const formatApproval = (approval: FileApproval[]): string[] => {
  const languages = approvalByLanguage(approval);
  if (!languages.length) {
    return [];
  }
  const lines = [
    "| Language | Downloads | Approved | Translated, not approved |",
    "| -------- | --------- | -------- | ------------------------ |",
    ...languages.map(
      (l) =>
        `| ${l.language} | ${modeLabels[l.mode]} | ${l.strings.approved}/${l.strings.total} | ${unapprovedCell(l.strings, l.words)} |`,
    ),
  ];
  const ready = languages
    .filter((l) => l.mode === "all" && !unapproved(l.strings))
    .map((l) => l.language);
  if (ready.length) {
    lines.push(
      "",
      `Nothing unapproved, so these can leave \`includeUnapproved\`: ${ready.join(", ")}.`,
    );
  }
  return lines;
};

/**
 * A code span, fenced with more backticks than any run inside it: a
 * backslash does not escape inside a span.
 */
const code = (text: string): string => {
  const longest = Math.max(
    0,
    ...[...text.matchAll(/`+/g)].map((m) => m[0].length),
  );
  const fence = "`".repeat(longest + 1);
  const pad = longest ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
};

/**
 * Prose that names placeholders and tags, which would otherwise be read as
 * HTML (`<li>`) or emphasis.
 */
const escape = (text: string): string =>
  text.replace(/[\\`*_<>[\]]/g, (c) => `\\${c}`);

/**
 * A Markdown account of a download for a pull request body or a GitHub step
 * summary: what was written, what failed, and which translations were left
 * out and why, so the deletions in the diff are explained where the
 * reviewer reads.
 */
export const formatSummary = ({
  written,
  failed,
  dropped,
  approval,
  approvalUnavailable,
}: DownloadSummary): string => {
  const lines: string[] = ["## Translation sync", ""];
  lines.push(
    failed.length
      ? `Downloaded ${plural(written.length, "file")}; ${plural(failed.length, "download")} failed.`
      : `Downloaded ${plural(written.length, "file")}.`,
  );
  if (failed.length) {
    lines.push("", `### Failed downloads (${failed.length})`, "");
    for (const f of failed) {
      lines.push(`- ${code(f.file)}: ${escape(f.error)}`);
    }
  }
  if (dropped.length) {
    lines.push(
      "",
      `### Translations left out (${dropped.length})`,
      "",
      "Their placeholders differ from the English message, so English shows in their place until they are fixed in Crowdin.",
      "",
    );
    for (const d of dropped) {
      lines.push(`- ${code(d.file)} ${code(d.id)}: ${escape(d.message)}`);
      if (d.english !== undefined) {
        lines.push(`  - en: ${code(d.english)}`);
        lines.push(`  - translated: ${code(d.translation ?? "")}`);
      }
    }
  }
  if (approval.length || approvalUnavailable.length) {
    lines.push(
      "",
      "### Approval",
      "",
      "Crowdin's counts of this repo's strings. A language that downloads approved translations only shows its unapproved strings in English; for a language in `includeUnapproved`, they are what would show in English if it left the list.",
    );
    const table = formatApproval(approval);
    if (table.length) {
      lines.push("", ...table);
    }
    const byFile = approval
      .filter((a) => unapproved(a.strings))
      .sort(
        (a, b) =>
          a.language.localeCompare(b.language) || a.file.localeCompare(b.file),
      );
    if (byFile.length) {
      lines.push(
        "",
        "<details><summary>Unapproved strings by file</summary>",
        "",
        "| File | Language | Translated, not approved |",
        "| ---- | -------- | ------------------------ |",
        ...byFile.map(
          (a) =>
            `| ${code(a.file)} | ${a.language} | ${unapprovedCell(a.strings, a.words)} |`,
        ),
        "",
        "</details>",
      );
    }
    if (approvalUnavailable.length) {
      lines.push("", "Counts unavailable, so missing from the table:", "");
      for (const u of approvalUnavailable) {
        lines.push(`- ${code(u.file)}: ${escape(u.error)}`);
      }
    }
  }
  return lines.join("\n") + "\n";
};
