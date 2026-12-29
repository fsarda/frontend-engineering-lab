import {
  estimatePercentile,
  mergeHistograms,
  MIN_INTERACTION_MS,
  sampleCount,
  VITAL_THRESHOLDS,
  type Histogram,
  type SlowFrame,
  type Visit,
  type VitalName,
} from "@lab/perf-kit";

export interface RunRow {
  app: string;
  variant: string;
  visits: number;
  seconds: number;
  fps: number;
  /** Percentage of the time in tasks of 50 ms or more. */
  blocked: number;
  /** Estimated 75th percentile, in ms. Missing when no interaction took 16 ms. */
  interactionP75: number | undefined;
  marks: MarkRow[];
}

export interface MarkRow {
  name: string;
  count: number;
  p50: number;
  p75: number;
  p95: number;
}

const COMMON_METRICS = new Set(["frame", "long-task", "long-animation-frame", "interaction"]);

function groupBy<T>(items: readonly T[], key: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return [...groups.values()];
}

/** Adds up all the visits, with one row per case and variant. */
export function summarizeRuns(visits: readonly Visit[]): RunRow[] {
  const runs = visits.flatMap(({ app, runs }) =>
    Object.entries(runs).map(([variant, metrics]) => ({ app, variant, metrics })),
  );

  return groupBy(runs, ({ app, variant }) => `${app}\n${variant}`)
    .map((group): RunRow => {
      const { app, variant } = group[0]!;
      const merged = (metric: string) =>
        mergeHistograms(group.flatMap(({ metrics }): Histogram[] => (metrics[metric] ? [metrics[metric]] : [])));
      const frames = merged("frame");
      const interactions = merged("interaction");
      const marks = new Set(
        group.flatMap(({ metrics }) => Object.keys(metrics)).filter((metric) => !COMMON_METRICS.has(metric)),
      );
      return {
        app,
        variant,
        visits: group.length,
        seconds: frames.sum / 1000,
        fps: frames.sum > 0 ? (sampleCount(frames) * 1000) / frames.sum : 0,
        blocked: frames.sum > 0 ? Math.min(100, (merged("long-task").sum * 100) / frames.sum) : 0,
        interactionP75:
          sampleCount(interactions) > 0 ? Math.max(MIN_INTERACTION_MS, estimatePercentile(interactions, 75)) : undefined,
        marks: [...marks].sort().map((name) => {
          const histogram = merged(name);
          return {
            name,
            count: sampleCount(histogram),
            p50: estimatePercentile(histogram, 50),
            p75: estimatePercentile(histogram, 75),
            p95: estimatePercentile(histogram, 95),
          };
        }),
      };
    })
    .sort((a, b) => a.app.localeCompare(b.app) || a.fps - b.fps);
}

export interface VitalRow {
  name: VitalName;
  visits: number;
  p75: number;
  rating: "Good" | "Needs improvement" | "Poor";
}

/** The 75th percentile of each vital, which is how Google rates a page. */
export function summarizeVitals(visits: readonly Visit[]): VitalRow[] {
  return (Object.keys(VITAL_THRESHOLDS) as VitalName[]).flatMap((name) => {
    const values = visits.flatMap(({ vitals }) => vitals[name] ?? []).sort((a, b) => a - b);
    if (values.length === 0) return [];
    const p75 = values[Math.ceil(values.length * 0.75) - 1]!;
    const [good, poor] = VITAL_THRESHOLDS[name];
    return [{ name, visits: values.length, p75, rating: p75 <= good ? "Good" : p75 <= poor ? "Needs improvement" : "Poor" }];
  });
}

export function slowestFrames(visits: readonly Visit[], limit = 5): (SlowFrame & { app: string })[] {
  return visits
    .flatMap(({ app, slowFrames }) => slowFrames.map((frame) => ({ app, ...frame })))
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, limit);
}
