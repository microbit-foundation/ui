/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { cleanup, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { afterEach, expect, it } from "vitest";
import { Button } from "../src";
import { renderTranslated } from "./simulate-translation";

afterEach(cleanup);

it("renders without an IntlProvider when not loading", () => {
  // Test renders commonly lack the provider; only a loading button may
  // require it (the spinner's localized label).
  render(<Button>Save</Button>);
  expect(screen.getByRole("button", { name: "Save" })).not.toBeNull();
});

it("isLoading shows a spinner and disables the button", () => {
  render(
    <IntlProvider locale="en">
      <Button isLoading>Save</Button>
    </IntlProvider>,
  );
  const button = screen.getByRole("button");
  expect(button.hasAttribute("disabled")).toBe(true);
  expect(button.getAttribute("data-loading")).toBe("");
  expect(screen.getByRole("status", { name: "Loading" })).not.toBeNull();
});

it("isLoading keeps the label in the layout so the button holds its size", () => {
  // The label is hidden with opacity, not removed, so a row of buttons
  // doesn't reflow mid-submit.
  render(
    <IntlProvider locale="en">
      <Button isLoading startIcon={<span>icon</span>}>
        Save
      </Button>
    </IntlProvider>,
  );
  const button = screen.getByRole("button", { name: /Save/ });
  expect(button.textContent).toContain("Save");
  expect(button.textContent).toContain("icon");
});

it("survives a page translator while startIcon and endIcon toggle", () => {
  const icon = <span>i</span>;
  expect(() =>
    renderTranslated(
      <Button>Save</Button>,
      <Button startIcon={icon}>Save</Button>,
      <Button startIcon={icon} endIcon={icon}>
        Save
      </Button>,
      <Button>Save</Button>,
    ),
  ).not.toThrow();
});

it("survives a page translator while isLoading toggles", () => {
  const container = renderTranslated(
    <Button startIcon={<span>i</span>}>Save</Button>,
    <Button startIcon={<span>i</span>} isLoading>
      Save
    </Button>,
    <Button startIcon={<span>i</span>}>Save</Button>,
  );
  expect(container.querySelector("button")!.textContent).toContain("[Save]");
});
