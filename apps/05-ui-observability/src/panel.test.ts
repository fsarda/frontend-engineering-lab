import { addSample, createHistogram, type Visit } from "@lab/perf-kit";
import { describe, expect, it } from "vitest";
import { slowestFrames, summarizeRuns, summarizeVitals } from "./aggregate.ts";
import { toOtlp } from "./otlp.ts";

function histogramOf(...samples: number[]) {
  const histogram = createHistogram();
  for (const sample of samples) addSample(histogram, sample);
  return histogram;
}

function visit(overrides: Partial<Visit>): Visit {
  return { id: "a", app: "case", startedAt: 1_000, updatedAt: 2_000, vitals: {}, runs: {}, slowFrames: [], ...overrides };
}

describe("summarizeRuns", () => {
  it("adds up the visits of a variant instead of averaging their averages", () => {
    const [row] = summarizeRuns([
      visit({ runs: { naive: { frame: histogramOf(100), "long-task": histogramOf(90) } } }),
      visit({ runs: { naive: { frame: histogramOf(...Array<number>(90).fill(10)) } } }),
    ]);
    expect(row).toMatchObject({ visits: 2, seconds: 1, fps: 91, blocked: 9, interactionP75: undefined });
  });

  it("lists the marks of each case", () => {
    const [row] = summarizeRuns([visit({ runs: { naive: { frame: histogramOf(16), update: histogramOf(3, 3) } } })]);
    expect(row!.marks.map(({ name, count }) => [name, count])).toEqual([["update", 2]]);
  });
});

describe("summarizeVitals", () => {
  it("rates the 75th percentile and leaves out vitals without data", () => {
    const visits = [100, 150, 300, 900].map((INP) => visit({ vitals: { INP } }));
    expect(summarizeVitals(visits)).toEqual([{ name: "INP", visits: 4, p75: 300, rating: "Needs improvement" }]);
  });
});

it("finds the slowest frames of all visits", () => {
  const frame = (durationMs: number) => ({ variant: "naive", durationMs, invoker: "", source: "" });
  const visits = [visit({ slowFrames: [frame(80), frame(60)] }), visit({ slowFrames: [frame(200)] })];
  expect(slowestFrames(visits, 2).map(({ durationMs }) => durationMs)).toEqual([200, 80]);
});

describe("toOtlp", () => {
  const body = toOtlp([visit({ runs: { naive: { frame: histogramOf(16, 20) } }, vitals: { CLS: 0.1 } })], 5_000);
  const [duration, vital] = body.resourceMetrics[0]!.scopeMetrics[0]!.metrics as any[];

  it("sends durations as cumulative histograms", () => {
    expect(duration.histogram.aggregationTemporality).toBe(2);
    const point = duration.histogram.dataPoints[0];
    expect(point).toMatchObject({ count: "2", sum: 36, startTimeUnixNano: "1000000000", timeUnixNano: "5000000000" });
    expect(point.bucketCounts).toHaveLength(point.explicitBounds.length + 1);
  });

  it("sends vitals as gauges", () => {
    expect(vital).toMatchObject({ name: "ui.vital.cls", gauge: { dataPoints: [{ asDouble: 0.1 }] } });
  });

  it("leaves out the histogram of a visit that has none, which collectors reject", () => {
    const [metrics] = toOtlp([visit({ vitals: { LCP: 1 } })], 0).resourceMetrics[0]!.scopeMetrics;
    expect(metrics!.metrics.map(({ name }) => name)).toEqual(["ui.vital.lcp"]);
  });
});
