/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { ReactNode } from "react";
import { css } from "styled-system/css";

export interface TextWrapProps {
  children?: ReactNode;
  /**
   * The element to render. `span` (the default) is valid anywhere text is;
   * use `div` where the content is usually block-level, as a `span` may only
   * contain phrasing content.
   */
  as?: "span" | "div";
  /**
   * Replaces the default `display: contents` styling. Use it to restyle the
   * wrapper between states rather than swapping it for another element,
   * which would remove and recreate the text.
   */
  className?: string;
}

/**
 * An element around content that may be text, so page translators can't
 * crash React.
 *
 * Translators such as Google Translate replace text nodes with their own
 * elements. React still holds the originals, so removing one, or inserting a
 * sibling before one, throws `NotFoundError` and crashes the app. Wrap
 * `children` and other ReactNode props that come after a sibling that can
 * be inserted or removed, or that are themselves rendered conditionally, so
 * React removes and inserts against this element instead.
 *
 * `display: contents` lays the children out as if unwrapped, e.g. as
 * separate flex items.
 */
export const TextWrap = ({
  children,
  as: Element = "span",
  className,
}: TextWrapProps) => (
  <Element className={className ?? css({ display: "contents" })}>
    {children}
  </Element>
);
