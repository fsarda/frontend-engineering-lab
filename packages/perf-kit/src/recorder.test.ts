import { expect, test } from "vitest";
import { createRecorder } from "./recorder.ts";

test("groups samples by metric", () => {
  const recorder = createRecorder();
  recorder.record("a", 1);
  recorder.record("a", 3);
  recorder.record("b", 5);

  const { metrics } = recorder.report();
  expect(metrics.a).toMatchObject({ count: 2, median: 2 });
  expect(metrics.b).toMatchObject({ count: 1, median: 5 });
});

test("measureSince records elapsed time and leaves no timeline entries behind", () => {
  const recorder = createRecorder();
  recorder.measureSince("latency", performance.now() - 50);

  expect(recorder.report().metrics.latency?.median).toBeGreaterThanOrEqual(50);
  expect(performance.getEntriesByName("latency")).toHaveLength(0);
});

test("reset drops earlier samples and restarts the clock", () => {
  const recorder = createRecorder();
  recorder.record("a", 1);
  recorder.reset();

  const report = recorder.report();
  expect(report.metrics).toEqual({});
  expect(report.durationMs).toBeLessThan(1000);
});
