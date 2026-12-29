import { createRandom } from "@lab/data-sim";
import { addSample, createHistogram, estimatePercentile, type Recorder } from "@lab/perf-kit";

export const SAMPLES = 1_000_000;

export interface Cost {
  recordMs: number;
  percentileMs: number;
  /** Size as JSON, which is what a visit stores or sends. */
  bytes: number;
  p75: number;
}

/** Frame times like those of a page with some slow frames. */
export function createSamples(count: number): Float64Array {
  const random = createRandom(1);
  return Float64Array.from({ length: count }, () => (random() < 0.9 ? 16 + random() : 20 + random() ** 3 * 400));
}

function measure<T>(record: () => T, percentile: (stored: T) => number): Cost {
  const start = performance.now();
  const stored = record();
  const recorded = performance.now();
  const p75 = percentile(stored);
  const done = performance.now();
  return { recordMs: recorded - start, percentileMs: done - recorded, bytes: JSON.stringify(stored).length, p75 };
}

/** Keeps every sample, and sorts them to find a percentile. */
export const measureArray = (samples: Float64Array): Cost =>
  measure(
    () => {
      const values: number[] = [];
      for (const sample of samples) values.push(sample);
      return values;
    },
    (values) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.75) - 1]!,
  );

/** Keeps only how many samples fell in each bucket. */
export const measureHistogram = (samples: Float64Array): Cost =>
  measure(
    () => {
      const histogram = createHistogram();
      for (const sample of samples) addSample(histogram, sample);
      return histogram;
    },
    (histogram) => estimatePercentile(histogram, 75),
  );

export function recordCost(recorder: Recorder, name: string, cost: Cost): void {
  recorder.record(`cost:${name}:record`, cost.recordMs);
  recorder.record(`cost:${name}:percentile`, cost.percentileMs);
  recorder.record(`cost:${name}:bytes`, cost.bytes);
  recorder.record(`cost:${name}:p75`, cost.p75);
}
