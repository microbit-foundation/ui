/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Input, Modal, ModalBody } from "../src";
import { at, timeout } from "../src/polyfills";

describe("at", () => {
  const call = <T,>(target: ArrayLike<T>, index: number) =>
    at.call(target, index) as T | undefined;

  it("indexes from the start", () => {
    expect(call(["a", "b", "c"], 0)).toEqual("a");
    expect(call(["a", "b", "c"], 2)).toEqual("c");
  });

  it("indexes from the end", () => {
    expect(call(["a", "b", "c"], -1)).toEqual("c");
    expect(call(["a", "b", "c"], -3)).toEqual("a");
  });

  it("returns undefined when out of range", () => {
    expect(call(["a"], 1)).toBeUndefined();
    expect(call(["a"], -2)).toBeUndefined();
    expect(call([], -1)).toBeUndefined();
  });

  it("truncates and coerces the index", () => {
    expect(call(["a", "b", "c"], 1.9)).toEqual("b");
    expect(call(["a", "b", "c"], -1.9)).toEqual("c");
    expect(call(["a", "b", "c"], NaN)).toEqual("a");
    expect(call(["a", "b", "c"], undefined as unknown as number)).toEqual("a");
  });

  it("works on strings", () => {
    expect(call("abc", -1)).toEqual("c");
  });
});

describe("AbortSignal.timeout", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("aborts with a TimeoutError once the time is up", () => {
    vi.useFakeTimers();
    const signal = timeout(100);
    vi.advanceTimersByTime(99);
    expect(signal.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    expect(signal.aborted).toBe(true);
    expect((signal.reason as DOMException).name).toEqual("TimeoutError");
  });
});

describe("a browser without AbortSignal.timeout", () => {
  const native = Object.getOwnPropertyDescriptor(AbortSignal, "timeout")!;

  beforeEach(() => {
    Reflect.deleteProperty(AbortSignal, "timeout");
    // react-aria only waits for an on-screen keyboard on touch devices.
    Object.defineProperty(navigator, "maxTouchPoints", {
      value: 5,
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
    Object.defineProperty(AbortSignal, "timeout", native);
    Reflect.deleteProperty(navigator, "maxTouchPoints");
  });

  it("reveals a modal that focuses a text input", async () => {
    vi.resetModules();
    await import("../src/polyfills");
    render(
      <IntlProvider locale="en">
        <Modal isOpen onClose={() => {}} aria-label="New project">
          <ModalBody>
            <Input aria-label="Name" autoFocus />
          </ModalBody>
        </Modal>
      </IntlProvider>,
    );
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(document.activeElement).toBe(input);
    const hiddenAncestor = () => input.closest('[style*="opacity: 0"]');
    expect(hiddenAncestor()).not.toBeNull();
    await waitFor(() => expect(hiddenAncestor()).toBeNull(), { timeout: 2000 });
  });
});
