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
   * Replaces the default `display: contents` styling. Use it to restyle the
   * wrapper between states rather than swapping it for another element,
   * which would remove and recreate the text.
   */
  className?: string;
}

/**
 * A `<span>` around content that may be text, so page translators can't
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
export const TextWrap = ({ children, className }: TextWrapProps) => (
  <span className={className ?? css({ display: "contents" })}>{children}</span>
);
