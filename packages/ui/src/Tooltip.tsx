/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { ReactElement, ReactNode, RefObject } from "react";
import { Tooltip as RACTooltip, TooltipTrigger } from "react-aria-components";
import { css, cx } from "styled-system/css";
import { tooltip } from "styled-system/recipes";
import { SystemStyleObject } from "styled-system/types";
import { PopoverArrow } from "./PopoverArrow";
import { TextWrap } from "./TextWrap";

export interface TooltipProps {
  /**
   * Tooltip body. Not named `content`: Panda extracts utility-named props
   * with literal values from any JSX component, so a `content` prop taking a
   * string would emit a broken CSS `content` rule.
   */
  label: ReactNode;
  /** A single focusable trigger element (e.g. a Button). */
  children: ReactElement;
  /**
   * Which side of the trigger the tooltip prefers. A preference, not a
   * promise: react-aria flips it at runtime when the tooltip would leave the
   * viewport, so pick the side that reads right rather than one that dodges
   * an edge.
   *
   * `top`/`bottom` are direction-neutral and suit most tooltips.
   * `start`/`end` follow reading order and mirror in RTL. `left`/`right` are
   * screen sides and never mirror — reach for them only when the trigger is
   * pinned to a physical edge.
   */
  placement?:
    | "top"
    | "bottom"
    | "start"
    | "end"
    | "left"
    | "right"
    | "top start"
    | "top end"
    | "bottom start"
    | "bottom end"
    | "start top"
    | "start bottom"
    | "end top"
    | "end bottom"
    | "left top"
    | "left bottom"
    | "right top"
    | "right bottom";
  hasArrow?: boolean;
  /** Controlled open state (otherwise hover/focus driven). */
  isOpen?: boolean;
  /**
   * Stops hover and focus opening the tooltip; the trigger is unaffected.
   * Use this, not `isOpen={false}`, to turn a tooltip off for a while:
   * react-aria still records hover and focus while it's forced shut, and the
   * tooltip opens by itself when control is handed back.
   */
  isDisabled?: boolean;
  /**
   * Anchor element for positioning, when the child cannot register itself as
   * the trigger (i.e. it is not a RAC component or `Focusable`).
   */
  triggerRef?: RefObject<HTMLElement | null>;
  /**
   * Hover open delay in ms, defaulting to react-aria's 1500.
   *
   * The delay is per bout of interest, not per control: react-aria keeps a
   * global "warm" flag, so the first tooltip waits and every one after it opens
   * instantly until half a second or so after the last one closes. That is what
   * keeps a row of buttons from firing tooltips at a pointer merely crossing
   * them.
   *
   * **Pass 0 where the tooltip is the label** — an icon-only button, where the
   * text is the only explanation of the glyph and waiting for it reads as
   * broken. Leave it alone where the control already says what it is and the
   * tooltip adds detail.
   */
  delay?: number;
  /**
   * Close delay in ms, defaulting to react-aria's 500.
   *
   * This is what makes a tooltip hoverable, as WCAG 1.4.13 asks: react-aria
   * puts hover handlers on the tooltip that re-open it, but with an immediate
   * close it has unmounted before the pointer can cross the gap. Pass 0 where
   * the delay is wrong for a particular control.
   */
  closeDelay?: number;
  /**
   * Whether pressing the trigger closes the tooltip (RAC default true).
   *
   * react-aria binds this to keydown as well as pointerdown, so with the
   * default *any* key press dismisses the tooltip and only hover or focus
   * brings it back. Pass false where the tooltip's text is the point of the
   * control rather than a hint about an action.
   */
  shouldCloseOnPress?: boolean;
  css?: SystemStyleObject;
}

/**
 * Tooltip — react-aria-components TooltipTrigger + Tooltip in the dark
 * tooltip style. The child must be a focusable element so the tooltip is
 * reachable by keyboard (RAC requirement), unless `triggerRef` provides the
 * anchor and the caller manages open state and keyboard access itself.
 */
export const Tooltip = ({
  label,
  children,
  placement = "top",
  hasArrow,
  isOpen,
  isDisabled,
  triggerRef,
  delay,
  closeDelay,
  shouldCloseOnPress,
  css: cssProp,
}: TooltipProps) => (
  <TooltipTrigger
    isOpen={isOpen}
    isDisabled={isDisabled}
    delay={delay}
    closeDelay={closeDelay}
    shouldCloseOnPress={shouldCloseOnPress}
  >
    {/* The trigger: a ReactElement that TooltipTrigger needs directly. */}
    {/* eslint-disable-next-line microbit/translation-safe-text */}
    {children}
    <RACTooltip
      triggerRef={triggerRef}
      placement={placement}
      offset={hasArrow ? 8 : 4}
      className={cx(tooltip(), cssProp ? css(cssProp) : undefined)}
    >
      {hasArrow && <PopoverArrow css={{ "& svg": { fill: "gray.700" } }} />}
      <TextWrap>{label}</TextWrap>
    </RACTooltip>
  </TooltipTrigger>
);
