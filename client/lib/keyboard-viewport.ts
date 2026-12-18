export const KEYBOARD_VIEWPORT_RESIZE_THRESHOLD = 80;

export interface KeyboardViewportMeasurements {
  baselineHeight: number;
  layoutViewportHeight: number;
  visualViewportHeight?: number | null;
  keyboardHeight?: number | null;
  nativeKeyboardOpen?: boolean;
  focusedTextEntry?: boolean;
  browserKeyboardWasOpen?: boolean;
}

export interface KeyboardViewportState {
  visibleHeight: number;
  keyboardOpen: boolean;
  viewportResized: boolean;
}

function positiveHeight(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function resolveKeyboardViewport(
  measurements: KeyboardViewportMeasurements,
): KeyboardViewportState {
  const layoutHeight = positiveHeight(measurements.layoutViewportHeight);
  const visualHeight = positiveHeight(measurements.visualViewportHeight);
  const currentHeight = Math.min(...[layoutHeight, visualHeight].filter(
    (height): height is number => height !== null,
  ));
  const baselineHeight = positiveHeight(measurements.baselineHeight) ?? currentHeight;

  if (!Number.isFinite(currentHeight) || currentHeight <= 0 || baselineHeight <= 0) {
    return { visibleHeight: 0, keyboardOpen: false, viewportResized: false };
  }

  const heightReduction = baselineHeight - currentHeight;
  const viewportResized = heightReduction >= KEYBOARD_VIEWPORT_RESIZE_THRESHOLD;
  const keyboardOpen = Boolean(
    measurements.nativeKeyboardOpen
      || ((measurements.focusedTextEntry || measurements.browserKeyboardWasOpen)
        && viewportResized),
  );

  if (!keyboardOpen) {
    return { visibleHeight: currentHeight, keyboardOpen: false, viewportResized };
  }

  // Trust the shrunken viewport when the OS already resized it. Otherwise use
  // the keyboard plugin's height as a fallback for overlay keyboards.
  const keyboardHeight = positiveHeight(measurements.keyboardHeight);
  const visibleHeight = viewportResized
    ? currentHeight
    : keyboardHeight
      ? Math.max(1, baselineHeight - keyboardHeight)
      : currentHeight;

  return { visibleHeight, keyboardOpen: true, viewportResized };
}
