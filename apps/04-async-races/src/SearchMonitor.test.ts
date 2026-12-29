import { createRecorder } from "@lab/perf-kit";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { SearchMonitor } from "./SearchMonitor.ts";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => vi.useRealTimers());

function setup() {
  const recorder = createRecorder();
  return { monitor: new SearchMonitor(recorder), metrics: () => recorder.report().metrics };
}

test("counts an older result that replaces a newer one", () => {
  const { monitor, metrics } = setup();
  monitor.typed("c");
  monitor.typed("co");
  monitor.shown("co");
  monitor.shown("c");
  vi.runAllTimers();

  expect(metrics()["out-of-order"]?.count).toBe(1);
  expect(metrics()["wrong-when-settled"]?.total).toBe(1);
});

test("accepts results that arrive in order", () => {
  const { monitor, metrics } = setup();
  monitor.typed("c");
  monitor.typed("co");
  monitor.shown("c");
  monitor.shown("co");
  vi.runAllTimers();

  expect(metrics()["out-of-order"]).toBeUndefined();
  expect(metrics()["wrong-when-settled"]?.total).toBe(0);
  expect(metrics()["time-to-results"]?.count).toBe(1);
});

test("accepts an earlier query that was typed again", () => {
  const { monitor, metrics } = setup();
  monitor.typed("co");
  monitor.typed("cop");
  monitor.shown("cop");
  monitor.typed("co");
  monitor.shown("co");
  vi.runAllTimers();

  expect(metrics()["out-of-order"]).toBeUndefined();
  expect(metrics()["wrong-when-settled"]?.total).toBe(0);
});
