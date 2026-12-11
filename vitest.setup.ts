import "@testing-library/jest-dom/vitest";

// jsdom lacks a few DOM APIs that Radix Select/Popover call when opening with a selected value.
if (typeof Element !== "undefined") {
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
}
