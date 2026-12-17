/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 *
 * TEMPORARY: built-ins that our dependencies call but the oldest browsers the
 * apps support lack. Bundlers lower syntax, never built-ins. Import for side
 * effects, first in the app's entry module; see "Legacy browser support" in
 * the README.
 *
 * Remove each one when the support floor passes the versions it names.
 */

/** Safari < 15.4, Chrome < 92, Firefox < 90. Called by marked. */
export function at<T>(this: ArrayLike<T>, index: number): T | undefined {
  const i = Math.trunc(index) || 0;
  return this[i < 0 ? this.length + i : i];
}

for (const proto of [Array.prototype, String.prototype]) {
  if (!(proto as { at?: unknown }).at) {
    Object.defineProperty(proto, "at", {
      value: at,
      writable: true,
      configurable: true,
    });
  }
}

/**
 * Safari < 16, Chrome < 103, Firefox < 100. Called by react-aria when an
 * overlay opens on a touch device with a text input focused; the overlay stays
 * invisible if it throws.
 */
export function timeout(milliseconds: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(
    () =>
      controller.abort(new DOMException("signal timed out", "TimeoutError")),
    milliseconds,
  );
  return controller.signal;
}

if (!(AbortSignal as { timeout?: unknown }).timeout) {
  Object.defineProperty(AbortSignal, "timeout", {
    value: timeout,
    writable: true,
    configurable: true,
  });
}
