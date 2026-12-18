/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { renderTranslated } from "./simulate-translation";

afterEach(cleanup);

it("reproduces the crash for unwrapped text after an optional sibling", () => {
  // If this stops throwing, the components' translation tests prove nothing.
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
