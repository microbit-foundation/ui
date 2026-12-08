/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { forwardRef, ReactNode } from "react";
import { useIntl } from "react-intl";
import {
  Button as RACButton,
  ButtonProps as RACButtonProps,
} from "react-aria-components";
import { css, cx } from "styled-system/css";
import { button, ButtonVariantProps } from "styled-system/recipes";
import { SystemStyleObject } from "styled-system/types";
import { buttonIcon } from "./button-icon";
import { uiMessage } from "./messages";
import { Spinner } from "./Spinner";
import { TextWrap } from "./TextWrap";

const labelHidden = css({ opacity: 0 });

// A 1em spinner centred over the hidden label. Out of flow, so the label alone
// sets the button's size; the recipe's base `position: relative` is what it
// anchors to. Its own component so useIntl runs only while a button is
// actually loading — a bare Button must keep working without an IntlProvider
// (test renders commonly lack one).
const ButtonSpinner = () => {
  const intl = useIntl();
  return (
    <span
      className={css({
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      <Spinner
        aria-label={intl.formatMessage(uiMessage("ui.loading"))}
        css={{ width: "1em", height: "1em" }}
      />
    </span>
  );
};

export interface ButtonProps
  extends Omit<RACButtonProps, "className" | "children">,
    ButtonVariantProps {
  /** Per-instance style overrides, merged after the recipe. */
  css?: SystemStyleObject;
  className?: string;
  /** Icon rendered before the label. */
  startIcon?: ReactNode;
  /** Icon rendered after the label. */
  endIcon?: ReactNode;
  /**
   * Show a spinner in place of the label and disable interaction: the label
   * stays in the layout but invisible, so the button keeps its size, and the
   * dimmed disabled look applies.
   */
  isLoading?: boolean;
  children?: ReactNode;
}

/**
 * Button — react-aria-components <Button> styled with the `button` config
 * recipe. The recipe's interaction states are driven by RAC's data attributes
 * (see the preset's widened conditions), so disabled/hover/press/focus all work
 * without extra wiring.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant,
      size,
      tone,
      css: cssProp,
      className,
      startIcon,
      endIcon,
      isLoading,
      children,
      ...rest
    },
    ref,
  ) {
    return (
      <RACButton
        ref={ref}
        className={cx(
          button({ variant, size, tone }),
          cssProp ? css(cssProp) : undefined,
          className,
        )}
        data-loading={isLoading ? "" : undefined}
        {...rest}
        isDisabled={isLoading || rest.isDisabled}
      >
        {isLoading ? <ButtonSpinner /> : null}
        {/* While loading the label is hidden with opacity, not removed: it
            keeps the button the size it is when idle, so a row of buttons
            doesn't reflow. Still in the accessibility tree, so the button
            keeps its name. Only the class changes, never the structure, so
            a page translator's rewrite of the text can't crash React (see
            TextWrap). */}
        <TextWrap className={isLoading ? labelHidden : undefined}>
          {startIcon ? (
            <span className={buttonIcon({ side: "start" })}>{startIcon}</span>
          ) : null}
          <TextWrap>{children}</TextWrap>
          {endIcon ? (
            <span className={buttonIcon({ side: "end" })}>{endIcon}</span>
          ) : null}
        </TextWrap>
      </RACButton>
    );
  },
);
