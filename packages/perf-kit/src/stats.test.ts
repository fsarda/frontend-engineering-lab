import { expect, test } from "vitest";
import { summarize } from "./stats.ts";

test("summarizes an odd number of values without changing the input", () => {
  const values = [30, 10, 20];
  expect(summarize(values)).toEqual({ count: 3, min: 10, median: 20, p95: 30, max: 30, total: 60 });
  expect(values).toEqual([30, 10, 20]);
});

test("averages the two middle values when the count is even", () => {
  expect(summarize([1, 2, 3, 10]).median).toBe(2.5);
});

test("p95 leaves out the top 5%", () => {
  const values = Array.from({ length: 100 }, (_, i) => i + 1);
  expect(summarize(values).p95).toBe(95);
});

test("returns zeros when there are no values", () => {
  expect(summarize([])).toEqual({ count: 0, min: 0, median: 0, p95: 0, max: 0, total: 0 });
});
