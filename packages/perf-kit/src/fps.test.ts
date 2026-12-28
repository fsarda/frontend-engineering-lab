// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { startFpsMeter } from "./fps.ts";

let nextFrame: FrameRequestCallback | undefined;

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    nextFrame = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {
    nextFrame = undefined;
  });
});
afterEach(() => vi.unstubAllGlobals());

function frameAt(now: number) {
  nextFrame?.(now);
}

test("reports frames per second for each window", () => {
  const samples: number[] = [];
  startFpsMeter((fps) => samples.push(fps), 500);

  for (let now = 0; now <= 500; now += 20) frameAt(now);
  expect(samples).toEqual([50]);
});

test("ignores the time the tab was hidden", () => {
  const samples: number[] = [];
  startFpsMeter((fps) => samples.push(fps), 500);

  frameAt(0);
  document.dispatchEvent(new Event("visibilitychange"));
  for (let now = 60_000; now <= 60_500; now += 20) frameAt(now);
  expect(samples).toEqual([50]);
});

test("stops reporting", () => {
  const onSample = vi.fn();
  const stop = startFpsMeter(onSample, 500);
  frameAt(0);
  stop();
  frameAt(1000);
  expect(onSample).not.toHaveBeenCalled();
});
