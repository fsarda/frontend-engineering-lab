import { describe, expect, it } from "vitest";
import {
  addSample,
  BUCKET_LIMITS,
  createHistogram,
  estimatePercentile,
  mergeHistograms,
  sampleCount,
} from "./histogram.ts";

function histogramOf(...samples: number[]) {
  const histogram = createHistogram();
  for (const sample of samples) addSample(histogram, sample);
  return histogram;
}

describe("histogram", () => {
  it("puts a sample equal to a limit in that limit's bucket, as OpenTelemetry does", () => {
    const { counts } = histogramOf(50, 50.1);
    expect(counts[BUCKET_LIMITS.indexOf(50)]).toBe(1);
    expect(counts[BUCKET_LIMITS.indexOf(75)]).toBe(1);
  });

  it("counts samples above the last limit", () => {
    const histogram = histogramOf(20_000);
    expect(histogram.counts.at(-1)).toBe(1);
    expect(estimatePercentile(histogram, 100)).toBe(20_000);
  });

  it("merges into the same result as recording everything together", () => {
    expect(mergeHistograms([histogramOf(1, 60), histogramOf(300)])).toEqual(histogramOf(1, 60, 300));
  });

  it("estimates percentiles inside the right bucket", () => {
    const histogram = histogramOf(...Array.from({ length: 100 }, (_, index) => index + 1));
    expect(estimatePercentile(histogram, 75)).toBeCloseTo(75);
    expect(estimatePercentile(histogram, 100)).toBe(100);
  });

  it("handles an empty histogram", () => {
    expect(sampleCount(createHistogram())).toBe(0);
    expect(estimatePercentile(createHistogram(), 75)).toBe(0);
  });
});
