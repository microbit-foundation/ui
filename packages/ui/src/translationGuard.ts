/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */

export type TranslationGuardMethod = "removeChild" | "insertBefore";

/**
 * Reports a DOM call the translation guard caught.
 *
 * React makes these calls after its components have rendered, so the stack
 * only shows React. `location` says where in the page it happened instead.
 */
export class TranslationGuardError extends Error {
  /**
   * The DOM call that would have thrown.
   */
  readonly method: TranslationGuardMethod;
  /**
   * The element the call was made on and a few of its ancestors, as tags
   * and classes, e.g. `div.card > p.text`. Attribute values are left out,
   * as they can hold user data.
   */
  readonly location: string;
  /**
   * Whether Google Translate had translated the page, judging by the
   * classes it adds to `<html>`. Other translators aren't detected.
   */
  readonly translated: boolean;
  /**
   * `<html lang>`, which some translators change to the target language.
   */
  readonly documentLang: string;

  constructor(
    method: TranslationGuardMethod,
    location: string,
    translated: boolean,
    documentLang: string,
  ) {
    super(
      `Page translator DOM conflict in ${method} at ${location || "unknown"} (translated: ${translated}, lang: ${documentLang || "unset"})`,
    );
    this.name = "TranslationGuardError";
    this.method = method;
    this.location = location;
    this.translated = translated;
    this.documentLang = documentLang;
  }
}

/**
 * How many elements `describeLocation` includes, starting from the one the
 * call was made on.
 */
const locationDepth = 3;

/**
 * An element as its tag and classes, e.g. `p.text.text--size_md`.
 */
const describeElement = (element: Element): string =>
  [element.localName, ...Array.from(element.classList)].join(".");

/**
 * The node and its nearest ancestors, outermost first, stopping at
 * `<body>`.
 */
const describeLocation = (node: Node): string => {
  const parts: string[] = [];
  for (
    let element = node instanceof Element ? node : node.parentElement;
    element && element !== document.body && parts.length < locationDepth;
    element = element.parentElement
  ) {
    parts.unshift(describeElement(element));
  }
  return parts.join(" > ");
};

let uninstall: (() => void) | undefined;

const isTranslated = () => {
  const classes = document.documentElement.classList;
  return (
    classes.contains("translated-ltr") || classes.contains("translated-rtl")
  );
};

/**
 * Stops page translators crashing React.
 *
 * Google Translate and similar replace text nodes with their own elements.
 * React still holds the originals, so when it later removes one, or inserts
 * a sibling before one, the browser throws `NotFoundError` and the app
 * crashes. Wrapping such text in `TextWrap` avoids this where we can see
 * it; this catches what slips through.
 *
 * It patches `Node.prototype.removeChild` and `insertBefore`, for the whole
 * page. When the node React names isn't where React thinks it is, the
 * removal is skipped and the insertion appends instead, so the content is
 * still shown, if out of order, and `onFire` is called rather than the
 * error thrown. Everything else goes through unchanged.
 *
 * Install it early, before a translator gets to the page: at startup, or
 * from an effect at the app root if reporting needs the app's state (return
 * the result from the effect). `onFire` is called the first time each
 * method is caught, with an error to report.
 *
 * Returns an uninstall function that removes the patches. Calling
 * `installTranslationGuard` again while the guard is installed is a no-op
 * that returns the same uninstall function.
 */
export const installTranslationGuard = (
  onFire: (error: TranslationGuardError) => void,
): (() => void) => {
  if (uninstall) {
    return uninstall;
  }
  if (typeof Node === "undefined") {
    return () => {};
  }
  const fired = new Set<TranslationGuardMethod>();
  const fire = (method: TranslationGuardMethod, parent: Node) => {
    if (fired.has(method)) {
      return;
    }
    fired.add(method);
    onFire(
      new TranslationGuardError(
        method,
        describeLocation(parent),
        isTranslated(),
        document.documentElement.lang,
      ),
    );
  };

  const proto = Node.prototype;
  const removeChild = proto.removeChild;
  const insertBefore = proto.insertBefore;

  proto.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      fire("removeChild", this);
      return child;
    }
    return removeChild.call(this, child) as T;
  };

  proto.insertBefore = function <T extends Node>(
    this: Node,
    node: T,
    child: Node | null,
  ): T {
    if (child && child.parentNode !== this) {
      fire("insertBefore", this);
      return this.appendChild(node);
    }
    return insertBefore.call(this, node, child) as T;
  };

  uninstall = () => {
    proto.removeChild = removeChild;
    proto.insertBefore = insertBefore;
    uninstall = undefined;
  };
  return uninstall;
};
