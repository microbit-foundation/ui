/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { describe, expect, it } from "vitest";
import {
  approvalByLanguage,
  formatSummary,
  type FileApproval,
} from "../src/summary.ts";

const none = { approval: [], approvalUnavailable: [] };

const counts = (total: number, translated: number, approved: number) => ({
  total,
  translated,
  approved,
});

const progress = (
  file: string,
  language: string,
  mode: FileApproval["mode"],
  strings: [number, number, number],
  words: [number, number, number],
): FileApproval => ({
  file,
  language,
  mode,
  strings: counts(...strings),
  words: counts(...words),
});

describe("formatSummary", () => {
  it("is a count alone when everything downloaded", () => {
    expect(
      formatSummary({
        written: ["lang/ui.fr.json"],
        failed: [],
        dropped: [],
        ...none,
      }),
    ).toBe("## Translation sync\n\nDownloaded 1 file.\n");
  });

  it("lists failures and the translations left out with both texts", () => {
    const summary = formatSummary({
      ...none,
      written: ["lang/ui.fr.json", "lang/ui.de.json"],
      failed: [{ file: "apps/x/other.json", error: "No file" }],
      dropped: [
        {
          file: "lang/ui.fr.json",
          id: "greeting",
          message: "missing {name}",
          english: "Hello {name}",
          translation: "Bonjour {nom}",
        },
      ],
    });
    expect(summary).toContain("Downloaded 2 files; 1 download failed.");
    expect(summary).toContain(
      "### Failed downloads (1)\n\n- `apps/x/other.json`: No file",
    );
    expect(summary).toContain("### Translations left out (1)");
    expect(summary).toContain(
      "- `lang/ui.fr.json` `greeting`: missing {name}\n  - en: `Hello {name}`\n  - translated: `Bonjour {nom}`",
    );
  });

  it("escapes tags in the reasons so Markdown shows them rather than rendering them", () => {
    const summary = formatSummary({
      ...none,
      written: [],
      failed: [{ file: "x.json", error: "Expected <ul> in `x`" }],
      dropped: [
        {
          file: "lang/ui.ko.json",
          id: "steps",
          message: "missing <li>, <p>, <ul>",
          english: "<p>Steps</p>",
          translation: "Other `text`",
        },
      ],
    });
    expect(summary).toContain("- `x.json`: Expected \\<ul\\> in \\`x\\`");
    expect(summary).toContain(
      "- `lang/ui.ko.json` `steps`: missing \\<li\\>, \\<p\\>, \\<ul\\>\n  - en: `<p>Steps</p>`\n  - translated: `` Other `text` ``",
    );
  });

  it("tables each language's approval and names the exemptions that can go", () => {
    const summary = formatSummary({
      written: ["lang/ui.fr.json"],
      failed: [],
      dropped: [],
      approval: [
        progress("apps/x/ui.en.json", "fr", "all", [10, 9, 6], [50, 45, 30]),
        progress("apps/x/docs/", "fr", "all", [20, 20, 20], [200, 200, 200]),
        progress("apps/x/ui.en.json", "ca", "all", [10, 10, 10], [50, 50, 50]),
        progress("apps/x/ui.en.json", "de", "approved", [10, 2, 1], [50, 9, 4]),
        progress(
          "apps/x/ui.en.json",
          "ja",
          "trial",
          [10, 10, 10],
          [50, 50, 50],
        ),
      ],
      approvalUnavailable: [{ file: "apps/x/other/", error: "No directory" }],
    });
    expect(summary).toContain(
      [
        "| Language | Downloads | Approved | Translated, not approved |",
        "| -------- | --------- | -------- | ------------------------ |",
        "| ca | everything | 10/10 | 0 |",
        "| de | approved only | 1/10 | 1 string, 5 words |",
        "| fr | everything | 26/30 | 3 strings, 15 words |",
        "| ja | approved only (trial) | 10/10 | 0 |",
        "",
        "Nothing unapproved, so these can leave `includeUnapproved`: ca.",
      ].join("\n"),
    );
    expect(summary).toContain(
      "| `apps/x/ui.en.json` | de | 1 string, 5 words |\n| `apps/x/ui.en.json` | fr | 3 strings, 15 words |",
    );
    expect(summary).not.toContain("| `apps/x/docs/` |");
    expect(summary).toContain("- `apps/x/other/`: No directory");
  });
});

describe("approvalByLanguage", () => {
  it("totals a language across files", () => {
    expect(
      approvalByLanguage([
        progress("a", "fr", "all", [1, 1, 0], [2, 2, 0]),
        progress("b", "fr", "all", [3, 2, 2], [4, 3, 3]),
      ]),
    ).toEqual([
      {
        language: "fr",
        mode: "all",
        strings: counts(4, 3, 2),
        words: counts(6, 5, 3),
      },
    ]);
  });
});
