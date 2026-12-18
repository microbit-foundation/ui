/**
 * (c) 2026, Micro:bit Educational Foundation and contributors
 *
 * SPDX-License-Identifier: MIT
 */
import { ReactNode, useMemo, useSyncExternalStore } from "react";
import {
  Button as RACButton,
  Text,
  UNSTABLE_Toast as RACToast,
  UNSTABLE_ToastContent as RACToastContent,
  UNSTABLE_ToastQueue as RACToastQueue,
  UNSTABLE_ToastRegion as RACToastRegion,
} from "react-aria-components";
import { useIntl } from "react-intl";
import { IconType } from "react-icons/lib";
import {
  RiAlertFill,
  RiCheckboxCircleFill,
  RiErrorWarningFill,
  RiInformationFill,
} from "react-icons/ri";
import { toast as toastRecipe } from "styled-system/recipes";
import { CloseIcon } from "./CloseIcon";
import { Icon } from "./Icon";
import { uiMessage } from "./messages";
import { darkSurface } from "./system";

export type ToastStatus = "info" | "success" | "warning" | "error";

export interface ToastContent {
  /** Dedup key: adding a toast whose id is already queued is a no-op. */
  id?: string;
  title?: ReactNode;
  description?: ReactNode;
  status?: ToastStatus;
  isClosable?: boolean;
}

// Enter/exit/reflow animation: queue updates run inside a view transition
// (react-aria's supported mechanism — toasts unmount synchronously, so CSS
// transitions on the element can't animate the exit). The keyframes and the
// ::view-transition rules live in base-preset.ts, scoped by this class,
// which marks the transition as toast-initiated while it runs: the rules
// select entering/exiting groups with `(*)`, avoiding view-transition-class
// (needs Safari 18.2/Chrome 125 vs 18.0/111 for the API itself), and the
// scoping keeps them — and the pointer-events override — away from any view
// transitions the app runs. Browsers without the API and reduced-motion
// users get the bare update.
const TRANSITION_CLASS = "microbit-ui-toast-transition";
let activeTransitions = 0;
const wrapUpdate = (fn: () => void) => {
  if (
    typeof document !== "undefined" &&
    document.startViewTransition &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    activeTransitions++;
    document.documentElement.classList.add(TRANSITION_CLASS);
    const transition = document.startViewTransition(fn);
    // A transition is routinely skipped — another update starts one while
    // this is still animating, or the tab is hidden — and the browser then
    // rejects its promises with "AbortError: Transition was skipped". The
    // DOM update has still run; only the animation is dropped. Settle on
    // rejection too (`.finally()` would re-throw, surfacing routine skips
    // as unhandled rejections in error reporting) and swallow `ready`,
    // which some engines reject without marking handled.
    transition.ready.catch(() => {});
    const settle = () => {
      if (--activeTransitions === 0) {
        document.documentElement.classList.remove(TRANSITION_CLASS);
      }
    };
    transition.finished.then(settle, settle);
  } else {
    fn();
  }
};

// Module-level queue shared by useToast() and the <ToastProvider/> region.
// (RAC's Toast API is still flagged UNSTABLE_*; the surface is small and behind
// this module, so a swap to a custom queue later is contained.)
export const toastQueue = new RACToastQueue<ToastContent>({
  maxVisibleToasts: 5,
  wrapUpdate,
});

// Index of our ids to the queue's own keys. The queue only exposes its
// visible slice — the newest `maxVisibleToasts` — so ids can't be resolved by
// scanning it: once newer toasts arrive an older one is still queued but out
// of sight, and dedup would let a second copy through while update() added
// rather than replaced. react-aria's per-toast `onClose` keeps this honest
// however a toast goes (timeout, close button, or update). clear() doesn't
// call onClose, so closeAll empties both.
const keysById = new Map<string, string>();

// Status icon (filled glyphs, coloured by the toast foreground = white
// here). Warning is a triangle, error a circle — the glyph must distinguish
// them because the colours alone don't reliably. The glyph is also what
// carries the status for assistive tech, via its accessible name (see
// ToastProvider).
const statusIcon: Record<ToastStatus, IconType> = {
  info: RiInformationFill,
  success: RiCheckboxCircleFill,
  warning: RiAlertFill,
  error: RiErrorWarningFill,
};

// Module scope so useSyncExternalStore doesn't resubscribe every render.
const subscribeToQueue = (fn: () => void) => toastQueue.subscribe(fn);
const getVisibleCount = () => toastQueue.visibleToasts.length;

/**
 * Mount once near the app root, inside the IntlProvider (the close button's
 * label and the status announcements are react-intl messages).
 * Renders the live region that announces and displays queued toasts.
 */
export const ToastProvider = () => {
  const intl = useIntl();
  const slots = toastRecipe();
  // The region's landmark label counts the visible toasts, so it has to
  // track the queue.
  const count = useSyncExternalStore(
    subscribeToQueue,
    getVisibleCount,
    getVisibleCount,
  );
  return (
    <RACToastRegion
      queue={toastQueue}
      aria-label={intl.formatMessage(uiMessage("ui.toast-region"), { count })}
      className={slots.region}
    >
      {({ toast }) => {
        const status = toast.content.status ?? "info";
        return (
          <RACToast
            toast={toast}
            className={toastRecipe({ status }).root}
            // A unique view-transition-name per toast creates its snapshot
            // group and lets old/new pair up across the transition.
            style={{ viewTransitionName: toast.key }}
          >
            <RACToastContent className={slots.content}>
              <Icon
                as={statusIcon[status]}
                className={slots.icon}
                aria-label={intl.formatMessage(
                  uiMessage(`ui.toast-status-${status}`),
                )}
              />
              <div className={slots.body}>
                {/* Text slots, which the toast is labelled and described by. */}
                {toast.content.title ? (
                  <Text slot="title" elementType="p" className={slots.title}>
                    {toast.content.title}
                  </Text>
                ) : null}
                {toast.content.description ? (
                  <Text
                    slot="description"
                    elementType="div"
                    className={slots.description}
                  >
                    {toast.content.description}
                  </Text>
                ) : null}
              </div>
            </RACToastContent>
            {toast.content.isClosable && (
              <RACButton
                slot="close"
                aria-label={intl.formatMessage(uiMessage("ui.close-action"))}
                // The card is dark at every status, and no app can tag a
                // surface the package ships. Tagged here, not on the card:
                // the tag covers the element it sits on, whose own ring is
                // drawn outside it, on the page.
                {...darkSurface}
                className={slots.closeButton}
              >
                <CloseIcon />
              </RACButton>
            )}
          </RACToast>
        );
      }}
    </RACToastRegion>
  );
};

export interface ToastOptions extends ToastContent {
  /** Auto-dismiss after this many ms. Default 5000. Ignored when `persistent`. */
  duration?: number;
  /**
   * Never auto-dismiss. The close button is forced on so the toast is not
   * permanent and unremovable.
   */
  persistent?: boolean;
}

export interface ToastFn {
  (options: ToastOptions): void;
  /**
   * Whether a toast with this id is still queued — displayed, or waiting
   * behind newer toasts for its turn.
   */
  isActive(id: string): boolean;
  /**
   * Replace a queued toast's content. The toast is re-added: it re-animates,
   * restarts any timeout, and takes its place at the front of the queue.
   */
  update(id: string, options: ToastOptions): void;
  /** Dismiss the toast with this id, if it is queued. */
  close(id: string): void;
  /** Dismiss every toast, queued as well as displayed. */
  closeAll(): void;
}

/**
 * useToast — imperative toast trigger:
 * `toast({ title, description, status, duration })`. There is no
 * `duration: null`; use `persistent: true` instead.
 */
export const useToast = (): ToastFn =>
  useMemo(() => {
    const isActive = (id: string) => keysById.has(id);
    const add = ({
      id,
      title,
      description,
      status,
      isClosable,
      duration,
      persistent,
    }: ToastOptions) => {
      if (id && isActive(id)) {
        return;
      }
      const key = toastQueue.add(
        {
          id,
          title,
          description,
          status,
          isClosable: isClosable || persistent,
        },
        {
          timeout: persistent ? undefined : duration ?? 5000,
          onClose: id
            ? // Only our own entry is ours to drop: an id reused after this
              // toast closed belongs to the later add.
              () => {
                if (keysById.get(id) === key) {
                  keysById.delete(id);
                }
              }
            : undefined,
        },
      );
      if (id) {
        keysById.set(id, key);
      }
    };
    const close = (id: string) => {
      const key = keysById.get(id);
      if (key !== undefined) {
        toastQueue.close(key);
      }
    };
    const update = (id: string, options: ToastOptions) => {
      close(id);
      add({ ...options, id });
    };
    // clear() empties the whole queue, including the toasts held back by
    // maxVisibleToasts. Closing the visible ones one by one would only
    // promote the queued ones into view. It's also a single update, so the
    // whole set exits in one view transition.
    const closeAll = () => {
      keysById.clear();
      toastQueue.clear();
    };
    return Object.assign(add, { isActive, update, close, closeAll });
  }, []);
