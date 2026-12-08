/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { render } from "@testing-library/react";
import { createElement, ReactElement } from "react";
import { IntlProvider } from "react-intl";

/**
 * Rewrite the text under `root` the way Google Translate does: each text
 * node that isn't just whitespace is detached and replaced by
 * `<font><font>…</font></font>`.
 *
 * React keeps references to the text nodes it created, so after this an
 * update that removes one, or inserts a node before one, throws
 * `NotFoundError` just as it does in a translated browser tab. Render a
 * component, call this, then rerender it in its other states: a component
 * that survives renders its text inside an element React can remove or
 * insert against as a whole.
 *
 * Pass `document.body` to include portalled content (popovers, modals).
 */
export const simulateTranslation = (root: Node = document.body): void => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode as Text);
  }
  for (const node of textNodes) {
    if (!node.data.trim() || !node.parentNode) {
      continue;
    }
    const outer = document.createElement("font");
    const inner = document.createElement("font");
    // Changed text, so a test can tell translated from untranslated.
    inner.textContent = `[${node.data}]`;
    outer.appendChild(inner);
    node.parentNode.replaceChild(outer, node);
  }
};

/**
 * Render each state in turn, with the page translated after the first, as
 * a user turning translation on and then using the app would. Throws if
 * React crashes on the translated text.
 *
 * Use it for any component that renders `children` or a ReactNode prop after
 * something that can be inserted or removed, passing states that toggle
 * that something.
 */
export const renderTranslated = (...states: ReactElement[]) => {
  const withIntl = (state: ReactElement) =>
    createElement(IntlProvider, { locale: "en" }, state);
  const [first, ...rest] = states;
  const { rerender, container } = render(withIntl(first));
  simulateTranslation(document.body);
  for (const state of rest) {
    rerender(withIntl(state));
  }
  return container;
};
