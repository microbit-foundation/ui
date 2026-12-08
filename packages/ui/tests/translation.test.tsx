/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { cleanup, render } from "@testing-library/react";
import { ReactElement } from "react";
import { Menu as RACMenu } from "react-aria-components";
import { IntlProvider } from "react-intl";
import { afterEach, expect, it } from "vitest";
import { Avatar, Button, FieldLabel, LinkButton, MenuItem } from "../src";
import { simulateTranslation } from "./simulate-translation";

afterEach(cleanup);

/**
 * Render each state in turn with the page "translated" after the first, as
 * a user switching translation on and then using the app would.
 */
const renderTranslated = (...states: ReactElement[]) => {
  const [first, ...rest] = states;
  const { rerender, container } = render(
    <IntlProvider locale="en">{first}</IntlProvider>,
  );
  simulateTranslation(document.body);
  for (const state of rest) {
    rerender(<IntlProvider locale="en">{state}</IntlProvider>);
  }
  return container;
};

it("reproduces the crash for unwrapped text beside an optional sibling", () => {
  // Guards the helper: if this stops throwing, the other tests prove nothing.
  const Unwrapped = ({ icon }: { icon: boolean }) => (
    <p>
      {icon ? <span>*</span> : null}
      {"Save"}
    </p>
  );
  expect(() =>
    renderTranslated(<Unwrapped icon={false} />, <Unwrapped icon />),
  ).toThrow();
});

it("Button survives startIcon and endIcon toggling", () => {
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

it("Button survives isLoading toggling", () => {
  const container = renderTranslated(
    <Button startIcon={<span>i</span>}>Save</Button>,
    <Button startIcon={<span>i</span>} isLoading>
      Save
    </Button>,
    <Button startIcon={<span>i</span>}>Save</Button>,
  );
  expect(container.querySelector("button")!.textContent).toContain("[Save]");
});

it("LinkButton survives icon toggling", () => {
  expect(() =>
    renderTranslated(
      <LinkButton href="#">Help</LinkButton>,
      <LinkButton href="#" startIcon={<span>i</span>}>
        Help
      </LinkButton>,
      <LinkButton href="#">Help</LinkButton>,
    ),
  ).not.toThrow();
});

it("FieldLabel survives isRequired toggling", () => {
  expect(() =>
    renderTranslated(
      <FieldLabel>Name</FieldLabel>,
      <FieldLabel isRequired>Name</FieldLabel>,
      <FieldLabel>Name</FieldLabel>,
    ),
  ).not.toThrow();
});

it("Avatar survives its image changing beside text children", () => {
  expect(() =>
    renderTranslated(
      <Avatar name="Ada Lovelace">new</Avatar>,
      <Avatar>new</Avatar>,
      <Avatar name="Ada Lovelace">new</Avatar>,
    ),
  ).not.toThrow();
});

it("MenuItem survives icon toggling", () => {
  const menu = (icon: boolean) => (
    <RACMenu aria-label="Actions">
      <MenuItem id="open" icon={icon ? <span>i</span> : undefined}>
        Open
      </MenuItem>
    </RACMenu>
  );
  expect(() =>
    renderTranslated(menu(false), menu(true), menu(false)),
  ).not.toThrow();
});
