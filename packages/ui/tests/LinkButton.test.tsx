/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { LinkButton } from "../src";
import { renderTranslated } from "./simulate-translation";

afterEach(cleanup);

it("survives a page translator while startIcon toggles", () => {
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
