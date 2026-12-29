/**
 * Upper limits of the buckets, in ms. They are closer together around the
 * values that matter: 16.7 ms (a frame at 60 FPS), 50 ms (a long task) and
 * 200 ms (a slow interaction).
 */
export const BUCKET_LIMITS = [
  1, 2, 4, 8, 12, 16, 17, 20, 25, 33, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2500, 4000, 8000,
];

/**
 * Counts of samples by duration. Its size does not depend on the number of
 * samples, and several can be added up, which percentiles do not allow.
 */
export interface Histogram {
  /** One count per limit, plus one for everything above the last limit. */
  counts: number[];
  sum: number;
  max: number;
}

export function createHistogram(): Histogram {
  return { counts: new Array<number>(BUCKET_LIMITS.length + 1).fill(0), sum: 0, max: 0 };
}

export function addSample(histogram: Histogram, ms: number): void {
  let bucket = 0;
  while (bucket < BUCKET_LIMITS.length && ms > BUCKET_LIMITS[bucket]!) bucket += 1;
  histogram.counts[bucket]! += 1;
  histogram.sum += ms;
  if (ms > histogram.max) histogram.max = ms;
}

export function mergeHistograms(histograms: readonly Histogram[]): Histogram {
  const merged = createHistogram();
  for (const { counts, sum, max } of histograms) {
    counts.forEach((count, bucket) => (merged.counts[bucket]! += count));
    merged.sum += sum;
    merged.max = Math.max(merged.max, max);
  }
  return merged;
}

export function sampleCount({ counts }: Histogram): number {
  return counts.reduce((total, count) => total + count, 0);
}

/**
 * Estimates a percentile. The right bucket is certain; the position inside it
 * assumes evenly spread samples, so the error is at most the bucket's width.
 */
export function estimatePercentile(histogram: Histogram, percentile: number): number {
  const rank = (percentile / 100) * sampleCount(histogram);
  let before = 0;
  for (const [bucket, count] of histogram.counts.entries()) {
    if (count > 0 && before + count >= rank) {
      const lower = BUCKET_LIMITS[bucket - 1] ?? 0;
      const upper = Math.min(BUCKET_LIMITS[bucket] ?? histogram.max, histogram.max);
      return lower + Math.max(0, upper - lower) * ((rank - before) / count);
    }
    before += count;
  }
  return 0;
}
