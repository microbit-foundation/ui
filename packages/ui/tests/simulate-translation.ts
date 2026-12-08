/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */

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
