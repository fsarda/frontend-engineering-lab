import { summarize, type Summary } from "./stats.ts";

export type MetricSummary = Summary;

export interface PerfReport {
  durationMs: number;
  metrics: Record<string, MetricSummary>;
}

export interface Recorder {
  record(metric: string, value: number): void;
  /**
   * Records the time since `startTime` (a `performance.now()` value) and adds
   * it to the browser's performance timeline, where DevTools shows it.
   */
  measureSince(metric: string, startTime: number): void;
  report(): PerfReport;
  reset(): void;
}

/**
 * Collects samples by metric name and summarizes them on demand.
 *
 * @param onRecord Also receives every sample. A reset does not affect it.
 */
export function createRecorder(onRecord?: (metric: string, value: number) => void): Recorder {
  const samples = new Map<string, number[]>();
  let startedAt = performance.now();

  function record(metric: string, value: number) {
    const values = samples.get(metric);
    if (values) values.push(value);
    else samples.set(metric, [value]);
    onRecord?.(metric, value);
  }

  return {
    record,
    measureSince(metric, startTime) {
      const end = performance.now();
      performance.measure(metric, { start: startTime, end });
      // The timeline keeps every entry until it is cleared, which would leak
      // memory in a high-frequency demo. DevTools has already captured it.
      performance.clearMeasures(metric);
      record(metric, end - startTime);
    },
    report() {
      return {
        durationMs: performance.now() - startedAt,
        metrics: Object.fromEntries(
          [...samples].map(([name, values]) => [name, summarize(values)]),
        ),
      };
    },
    reset() {
      samples.clear();
      startedAt = performance.now();
    },
  };
}
