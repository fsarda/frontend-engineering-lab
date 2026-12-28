// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { averageFps, startFrameMeter } from "./fps.ts";
import { summarize } from "./stats.ts";

let nextFrame: FrameRequestCallback | undefined;
const onFrame = vi.fn<(ms: number) => void>();
const onFps = vi.fn<(fps: number) => void>();

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {
    nextFrame = undefined;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test("reports every frame, and the frame rate once per window", () => {
  startFrameMeter({ onFrame, onFps, windowMs: 500 });
  for (let now = 0; now <= 500; now += 20) nextFrame?.(now);

  expect(onFrame).toHaveBeenCalledTimes(25);
  expect(onFrame).toHaveBeenLastCalledWith(20);
  expect(onFps.mock.calls).toEqual([[50]]);
});

test("ignores the time the tab was hidden", () => {
  startFrameMeter({ onFrame, onFps, windowMs: 500 });
  nextFrame?.(0);
  document.dispatchEvent(new Event("visibilitychange"));
  for (let now = 60_000; now <= 60_500; now += 20) nextFrame?.(now);

  expect(onFps.mock.calls).toEqual([[50]]);
  expect(Math.max(...onFrame.mock.calls.map(([ms]) => ms))).toBe(20);
});

test("stops reporting", () => {
  const stop = startFrameMeter({ onFrame, onFps });
  nextFrame?.(0);
  stop();
  nextFrame?.(1000);
  expect(onFrame).not.toHaveBeenCalled();
});

test("the average counts frozen time", () => {
  const frame = summarize([...Array.from({ length: 50 }, () => 20), 4_000]);
  expect(averageFps({ durationMs: 5_000, metrics: { frame } })).toBeCloseTo(10.2);
  expect(averageFps({ durationMs: 5_000, metrics: {} })).toBe(0);
});
