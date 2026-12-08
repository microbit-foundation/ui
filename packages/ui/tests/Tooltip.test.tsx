/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Button, Tooltip } from "../src";
import { renderTranslated } from "./simulate-translation";

afterEach(cleanup);

it("survives a page translator while the arrow toggles before the label", () => {
  const tooltip = (hasArrow: boolean) => (
    <Tooltip label="Hint" isOpen hasArrow={hasArrow}>
      <Button>Trigger</Button>
    </Tooltip>
  );
  renderTranslated(tooltip(false), tooltip(true), tooltip(false));
  // The tooltip portals to the body, outside the render container.
  expect(document.body.textContent).toContain("[Hint]");
});
