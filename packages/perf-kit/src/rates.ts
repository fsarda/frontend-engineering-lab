import type { PerfReport } from "./recorder.ts";

/** How many samples of a metric were recorded per second. A missing metric counts as zero. */
export function samplesPerSecond({ metrics, durationMs }: PerfReport, metric: string): number {
  return ((metrics[metric]?.count ?? 0) * 1000) / durationMs;
}

/**
 * Percentage of the time spent in tasks of 50 ms or more. No long tasks is a
 * valid result, so a missing metric counts as zero.
 */
export function longTaskShare({ metrics, durationMs }: PerfReport): number {
  return ((metrics["long-task"]?.total ?? 0) * 100) / durationMs;
}
