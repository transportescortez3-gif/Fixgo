import assert from "node:assert/strict";
import { resolveKeyboardViewport } from "./keyboard-viewport";

assert.deepEqual(
  resolveKeyboardViewport({
    baselineHeight: 840,
    layoutViewportHeight: 840,
    visualViewportHeight: 820,
  }),
  { visibleHeight: 820, keyboardOpen: false, viewportResized: false },
  "without a keyboard, use the smaller real viewport",
);

assert.deepEqual(
  resolveKeyboardViewport({
    baselineHeight: 840,
    layoutViewportHeight: 510,
    visualViewportHeight: 510,
    keyboardHeight: 300,
    nativeKeyboardOpen: true,
  }),
  { visibleHeight: 510, keyboardOpen: true, viewportResized: true },
  "do not subtract keyboard height a second time after native resize",
);

assert.deepEqual(
  resolveKeyboardViewport({
    baselineHeight: 840,
    layoutViewportHeight: 840,
    visualViewportHeight: 540,
    keyboardHeight: 300,
    nativeKeyboardOpen: true,
  }),
  { visibleHeight: 540, keyboardOpen: true, viewportResized: true },
  "trust the visual viewport when it already excludes the keyboard",
);

assert.deepEqual(
  resolveKeyboardViewport({
    baselineHeight: 840,
    layoutViewportHeight: 840,
    visualViewportHeight: 840,
    keyboardHeight: 290,
    nativeKeyboardOpen: true,
  }),
  { visibleHeight: 550, keyboardOpen: true, viewportResized: false },
  "use keyboard height only when the viewport did not shrink",
);

assert.deepEqual(
  resolveKeyboardViewport({
    baselineHeight: 840,
    layoutViewportHeight: 530,
    visualViewportHeight: 530,
    focusedTextEntry: true,
  }),
  { visibleHeight: 530, keyboardOpen: true, viewportResized: true },
  "infer an open browser keyboard from a focused field and a smaller viewport",
);

assert.deepEqual(
  resolveKeyboardViewport({
    baselineHeight: 840,
    layoutViewportHeight: 530,
    visualViewportHeight: 530,
  }),
  { visibleHeight: 530, keyboardOpen: false, viewportResized: true },
  "do not treat an unrelated viewport change as a keyboard without a focused field",
);

assert.deepEqual(
  resolveKeyboardViewport({
    baselineHeight: 530,
    layoutViewportHeight: 840,
    visualViewportHeight: 840,
    browserKeyboardWasOpen: true,
  }),
  { visibleHeight: 840, keyboardOpen: false, viewportResized: false },
  "clear browser keyboard state when the viewport returns to its baseline",
);

console.log("Keyboard viewport checks passed");
