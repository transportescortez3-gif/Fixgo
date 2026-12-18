import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { resolveKeyboardViewport } from "@/lib/keyboard-viewport";

const KEYBOARD_CLOSE_FALLBACK_MS = 600;
const FOCUS_SCROLL_DELAY_MS = 120;

function getCurrentViewportHeight(): number {
  const heights = [
    window.innerHeight,
    document.documentElement.clientHeight,
    window.visualViewport?.height,
  ].filter((height): height is number => typeof height === "number" && height > 0);

  return heights.length > 0 ? Math.min(...heights) : 0;
}

function isTextEntry(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || element.hasAttribute("disabled")) return false;
  if (element instanceof HTMLTextAreaElement || element.isContentEditable) return true;
  if (element instanceof HTMLSelectElement) return false;
  if (!(element instanceof HTMLInputElement)) return false;

  return !["button", "checkbox", "color", "file", "hidden", "image", "radio", "reset", "submit"]
    .includes(element.type);
}

function findScrollableAncestor(element: HTMLElement): HTMLElement | null {
  let parent = element.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const overflowY = window.getComputedStyle(parent).overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll")
      && parent.scrollHeight > parent.clientHeight + 1
    ) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

function keepFocusedEntryVisible(): void {
  const activeElement = document.activeElement;
  if (!isTextEntry(activeElement)) return;

  const scrollContainer = findScrollableAncestor(activeElement);
  if (!scrollContainer) return;

  const rect = activeElement.getBoundingClientRect();
  const containerRect = scrollContainer.getBoundingClientRect();
  const visualViewport = window.visualViewport;
  const viewportTop = visualViewport?.offsetTop ?? 0;
  const cssVisibleHeight = Number.parseFloat(
    document.documentElement.style.getPropertyValue("--app-visible-height"),
  );
  const viewportHeight = Math.min(
    cssVisibleHeight > 0 ? cssVisibleHeight : window.innerHeight,
    visualViewport?.height ?? window.innerHeight,
  );
  const visibleTop = Math.max(containerRect.top, viewportTop) + 8;
  const visibleBottom = Math.min(
    containerRect.bottom,
    viewportTop + viewportHeight,
  ) - 12;

  if (rect.bottom > visibleBottom) {
    scrollContainer.scrollTop += rect.bottom - visibleBottom;
  } else if (rect.top < visibleTop) {
    scrollContainer.scrollTop -= visibleTop - rect.top;
  }
}

export function useKeyboardViewport(): void {
  useEffect(() => {
    const root = document.documentElement;
    let baselineHeight = getCurrentViewportHeight();
    let keyboardHeight = 0;
    let nativeKeyboardOpen = false;
    let browserKeyboardWasOpen = false;
    let disposed = false;
    let viewportFrame = 0;
    let focusTimer: number | undefined;
    let hideFallbackTimer: number | undefined;
    let touchStart: { container: HTMLElement; clientY: number } | null = null;
    const savedScrollPositions = new Map<HTMLElement, number>();
    const manuallyScrolledContainers = new Set<HTMLElement>();
    const nativeListeners: Array<{ remove: () => Promise<void> | void }> = [];

    const clearKeyboardState = () => {
      root.classList.remove("keyboard-open");
      root.style.removeProperty("--app-visible-height");
      root.style.removeProperty("--app-visible-center");
    };

    const restoreScrollPositions = () => {
      const savedPositions = Array.from(savedScrollPositions.entries());
      const manuallyScrolled = new Set(manuallyScrolledContainers);
      savedScrollPositions.clear();
      manuallyScrolledContainers.clear();
      for (const [container, scrollTop] of savedPositions) {
        if (container.isConnected && !manuallyScrolled.has(container)) {
          container.scrollTop = scrollTop;
        }
      }
    };

    const updateViewport = () => {
      viewportFrame = 0;
      if (disposed) return;

      const state = resolveKeyboardViewport({
        baselineHeight,
        layoutViewportHeight: Math.min(
          window.innerHeight || Number.POSITIVE_INFINITY,
          document.documentElement.clientHeight || Number.POSITIVE_INFINITY,
        ),
        visualViewportHeight: window.visualViewport?.height,
        keyboardHeight,
        nativeKeyboardOpen,
        focusedTextEntry: isTextEntry(document.activeElement),
        browserKeyboardWasOpen,
      });

      if (!state.keyboardOpen) {
        const wasKeyboardOpen = root.classList.contains("keyboard-open");
        baselineHeight = state.visibleHeight || getCurrentViewportHeight();
        browserKeyboardWasOpen = false;
        if (wasKeyboardOpen) restoreScrollPositions();
        clearKeyboardState();
        return;
      }

      browserKeyboardWasOpen = !nativeKeyboardOpen && state.viewportResized;
      root.style.setProperty("--app-visible-height", `${Math.round(state.visibleHeight)}px`);
      root.style.setProperty("--app-visible-center", `${Math.round(state.visibleHeight / 2)}px`);
      root.classList.add("keyboard-open");
    };

    const scheduleViewportUpdate = () => {
      if (viewportFrame) return;
      viewportFrame = window.requestAnimationFrame(updateViewport);
    };

    const scheduleFocusedEntry = () => {
      if (focusTimer !== undefined) window.clearTimeout(focusTimer);
      focusTimer = window.setTimeout(() => {
        focusTimer = undefined;
        window.requestAnimationFrame(keepFocusedEntryVisible);
      }, FOCUS_SCROLL_DELAY_MS);
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Element | null;
      if (!isTextEntry(target)) return;
      if (!root.classList.contains("keyboard-open")) {
        savedScrollPositions.clear();
        manuallyScrolledContainers.clear();
        const container = findScrollableAncestor(target);
        if (container) savedScrollPositions.set(container, container.scrollTop);
      }
      scheduleFocusedEntry();
    };
    const onFocusOut = () => {
      window.setTimeout(scheduleViewportUpdate, FOCUS_SCROLL_DELAY_MS);
    };
    const onTouchStart = (event: TouchEvent) => {
      if (!root.classList.contains("keyboard-open")) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const container = findScrollableAncestor(target);
      touchStart = container && event.touches.length > 0
        ? { container, clientY: event.touches[0].clientY }
        : null;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!touchStart || event.touches.length === 0) return;
      if (Math.abs(event.touches[0].clientY - touchStart.clientY) >= 8) {
        manuallyScrolledContainers.add(touchStart.container);
        touchStart = null;
      }
    };
    const onTouchEnd = () => { touchStart = null; };
    const onWheel = (event: WheelEvent) => {
      if (!root.classList.contains("keyboard-open") || event.deltaY === 0) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const container = findScrollableAncestor(target);
      if (container) manuallyScrolledContainers.add(container);
    };
    const onWindowResize = () => {
      scheduleViewportUpdate();
      scheduleFocusedEntry();
    };
    const onVisualViewportResize = () => {
      scheduleViewportUpdate();
      scheduleFocusedEntry();
    };
    const onVisualViewportScroll = () => scheduleViewportUpdate();

    window.addEventListener("resize", onWindowResize);
    window.addEventListener("orientationchange", onWindowResize);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    document.addEventListener("touchmove", onTouchMove, { capture: true, passive: true });
    document.addEventListener("touchend", onTouchEnd, { capture: true, passive: true });
    document.addEventListener("touchcancel", onTouchEnd, { capture: true, passive: true });
    document.addEventListener("wheel", onWheel, { capture: true, passive: true });
    window.visualViewport?.addEventListener("resize", onVisualViewportResize);
    window.visualViewport?.addEventListener("scroll", onVisualViewportScroll);

    if (Capacitor.isNativePlatform()) {
      void (async () => {
        try {
          const { Keyboard } = await import("@capacitor/keyboard");
          if (disposed) return;

          const showListener = await Keyboard.addListener("keyboardWillShow", (info) => {
            nativeKeyboardOpen = true;
            keyboardHeight = info.keyboardHeight;
            scheduleViewportUpdate();
          });
          if (disposed) {
            void showListener.remove();
            return;
          }
          nativeListeners.push(showListener);

          const hideListener = await Keyboard.addListener("keyboardDidHide", () => {
            if (hideFallbackTimer !== undefined) window.clearTimeout(hideFallbackTimer);
            nativeKeyboardOpen = false;
            keyboardHeight = 0;
            browserKeyboardWasOpen = false;
            baselineHeight = getCurrentViewportHeight();
            scheduleViewportUpdate();
          });
          if (disposed) {
            void hideListener.remove();
            return;
          }
          nativeListeners.push(hideListener);

          const willHideListener = await Keyboard.addListener("keyboardWillHide", () => {
            if (hideFallbackTimer !== undefined) window.clearTimeout(hideFallbackTimer);
            hideFallbackTimer = window.setTimeout(() => {
              nativeKeyboardOpen = false;
              keyboardHeight = 0;
              browserKeyboardWasOpen = false;
              baselineHeight = getCurrentViewportHeight();
              scheduleViewportUpdate();
            }, KEYBOARD_CLOSE_FALLBACK_MS);
          });
          if (disposed) {
            void willHideListener.remove();
            return;
          }
          nativeListeners.push(willHideListener);
        } catch {
          // The browser viewport listeners remain active if the native plugin is unavailable.
        }
      })();
    }

    return () => {
      disposed = true;
      window.removeEventListener("resize", onWindowResize);
      window.removeEventListener("orientationchange", onWindowResize);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("touchcancel", onTouchEnd, true);
      document.removeEventListener("wheel", onWheel, true);
      window.visualViewport?.removeEventListener("resize", onVisualViewportResize);
      window.visualViewport?.removeEventListener("scroll", onVisualViewportScroll);
      if (viewportFrame) window.cancelAnimationFrame(viewportFrame);
      if (focusTimer !== undefined) window.clearTimeout(focusTimer);
      if (hideFallbackTimer !== undefined) window.clearTimeout(hideFallbackTimer);
      nativeListeners.forEach((listener) => { void listener.remove(); });
      clearKeyboardState();
    };
  }, []);
}
