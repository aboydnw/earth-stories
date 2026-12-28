import { expect, it } from "vitest";
import { categoricalPixels } from "./categoricalPixels.js";
it("preserves exact sparse classes and NoData without continuous-range quantization", () => {
  const colors = {
    "0": "#008000",
    "1": "#ff8000",
    "4": "#ffffff",
    "10000": "#0000ff",
  };
  expect([
    ...categoricalPixels(
      [0, 1, 4, 10000, -9999, 7],
      colors,
      "#111111",
      -9999,
      null,
    ),
  ]).toEqual([
    0, 128, 0, 255, 255, 128, 0, 255, 255, 255, 255, 255, 0, 0, 255, 255, 0, 0,
    0, 0, 17, 17, 17, 255,
  ]);
});
it("makes mask and nonfinite samples transparent", () => {
  expect([
    ...categoricalPixels(
      [1, NaN, 1],
      { "1": "#ffffff" },
      "#000000",
      null,
      new Uint8Array([0, 1, 1]),
    ),
  ]).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255]);
});
