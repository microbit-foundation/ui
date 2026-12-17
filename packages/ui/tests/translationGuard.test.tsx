/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { installTranslationGuard, TranslationGuardError } from "../src";

let uninstall: (() => void) | undefined;

afterEach(() => {
  cleanup();
  uninstall?.();
  uninstall = undefined;
  document.documentElement.classList.remove("translated-ltr");
  vi.restoreAllMocks();
});

/**
 * Replaces text nodes with <font> elements, as Google Translate does.
 */
const translate = () => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    nodes.push(walker.currentNode as Text);
  }
  for (const node of nodes) {
    if (node.data.trim()) {
      const font = document.createElement("font");
      font.textContent = `[${node.data}]`;
      node.replaceWith(font);
    }
  }
};

// An optional icon inserted before bare text: React inserts it before the
// text node, which the translator has replaced.
const Label = ({ icon }: { icon: boolean }) => (
  <p className="label label--md">
    {icon ? <span>*</span> : null}
    {"Save"}
  </p>
);

// Bare text removed outright. The second child makes React manage the text
// as a node of its own; a lone string child is set as textContent instead.
const Notice = ({ show }: { show: boolean }) => (
  <p>
    {show ? "Saved" : null}
    <span />
  </p>
);

it("crashes without the guard, so the tests below exercise it", () => {
  // React reports the error to console.error and jsdom reports it again as
  // a window error event; silence both.
  vi.spyOn(console, "error").mockImplementation(() => {});
  const swallow = (e: ErrorEvent) => e.preventDefault();
  window.addEventListener("error", swallow);
  try {
    const { rerender } = render(<Label icon={false} />);
    translate();
    expect(() => rerender(<Label icon />)).toThrow();
  } finally {
    window.removeEventListener("error", swallow);
  }
});

it("appends a node React would insert before a translated one", () => {
  const onFire = vi.fn<(error: TranslationGuardError) => void>();
  uninstall = installTranslationGuard(onFire);
  document.documentElement.classList.add("translated-ltr");
  document.documentElement.lang = "fr";
  const { container, rerender } = render(<Label icon={false} />);
  translate();
  rerender(<Label icon />);
  expect(container.textContent).toBe("[Save]*");
  expect(onFire).toHaveBeenCalledOnce();
  const error = onFire.mock.calls[0][0];
  expect(error).toBeInstanceOf(TranslationGuardError);
  expect(error).toMatchObject({
    name: "TranslationGuardError",
    method: "insertBefore",
    location: "div > p.label.label--md",
    translated: true,
    documentLang: "fr",
  });
  expect(error.message).toBe(
    "Page translator DOM conflict in insertBefore at div > p.label.label--md (translated: true, lang: fr)",
  );
});

it("reports the location as tags and classes, three levels deep", () => {
  const onFire = vi.fn();
  uninstall = installTranslationGuard(onFire);
  const Nested = ({ show }: { show: boolean }) => (
    <section className="page">
      <div className="card" data-testid="student-Alice">
        <Notice show={show} />
      </div>
    </section>
  );
  const { rerender } = render(<Nested show />);
  translate();
  rerender(<Nested show={false} />);
  expect(onFire).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ location: "section.page > div.card > p" }),
  );
});

it("skips removing a node a translator has replaced", () => {
  const onFire = vi.fn();
  uninstall = installTranslationGuard(onFire);
  const { rerender } = render(<Notice show />);
  translate();
  rerender(<Notice show={false} />);
  expect(onFire).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ method: "removeChild", translated: false }),
  );
  expect(onFire.mock.calls[0][0]).toBeInstanceOf(TranslationGuardError);
});

it("reports each method once and installs once", () => {
  const onFire = vi.fn();
  uninstall = installTranslationGuard(onFire);
  expect(installTranslationGuard(vi.fn())).toBe(uninstall);
  for (let i = 0; i < 2; i++) {
    const { rerender, unmount } = render(<Notice show />);
    translate();
    rerender(<Notice show={false} />);
    unmount();
  }
  expect(onFire).toHaveBeenCalledOnce();
});

it("leaves ordinary DOM calls alone", () => {
  const onFire = vi.fn();
  uninstall = installTranslationGuard(onFire);
  const { container, rerender } = render(<Label icon={false} />);
  rerender(<Label icon />);
  rerender(<Label icon={false} />);
  expect(container.textContent).toBe("Save");
  expect(onFire).not.toHaveBeenCalled();
});
