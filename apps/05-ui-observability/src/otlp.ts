import { BUCKET_LIMITS, sampleCount, type Visit, type VitalName } from "@lab/perf-kit";

const VITAL_UNITS: Record<VitalName, string> = { LCP: "ms", INP: "ms", CLS: "" };

const attribute = (key: string, value: string) => ({ key, value: { stringValue: value } });
const nanoseconds = (ms: number) => `${BigInt(Math.round(ms)) * 1_000_000n}`;

/**
 * Converts visits to an OTLP/HTTP JSON request body.
 *
 * Each visit is its own service instance with cumulative totals, so sending
 * the same visit twice replaces its data instead of counting it twice.
 *
 * @param now Time of the data points. Metric databases reject old ones, so it
 *   is the time of the export and not of the visit.
 */
export function toOtlp(visits: readonly Visit[], now: number) {
  return {
    resourceMetrics: visits.map((visit) => {
      const times = { startTimeUnixNano: nanoseconds(visit.startedAt), timeUnixNano: nanoseconds(now) };
      const durations = Object.entries(visit.runs).flatMap(([variant, metrics]) =>
        Object.entries(metrics).map(([metric, histogram]) => ({
          ...times,
          attributes: [attribute("ui.variant", variant), attribute("ui.metric", metric)],
          count: String(sampleCount(histogram)),
          sum: histogram.sum,
          max: histogram.max,
          bucketCounts: histogram.counts.map(String),
          explicitBounds: BUCKET_LIMITS,
        })),
      );
      const vitals = (Object.entries(visit.vitals) as [VitalName, number][]).map(([name, value]) => ({
        name: `ui.vital.${name.toLowerCase()}`,
        unit: VITAL_UNITS[name],
        gauge: { dataPoints: [{ timeUnixNano: times.timeUnixNano, asDouble: value }] },
      }));

      return {
        resource: {
          attributes: [attribute("service.name", visit.app), attribute("service.instance.id", visit.id)],
        },
        scopeMetrics: [
          {
            scope: { name: "@lab/perf-kit" },
            metrics: [
              ...(durations.length > 0
                ? [
                    {
                      name: "ui.duration",
                      unit: "ms",
                      // 2 = cumulative
                      histogram: { aggregationTemporality: 2, dataPoints: durations },
                    },
                  ]
                : []),
              ...vitals,
            ],
          },
        ],
      };
    }),
  };
}

/** Sends the visits to an OpenTelemetry collector. Throws if it does not accept them all. */
export async function sendVisits(visits: readonly Visit[], endpoint: string): Promise<void> {
  const response = await fetch(`${endpoint.replace(/\/+$/, "")}/v1/metrics`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(toOtlp(visits, Date.now())),
  });
  if (!response.ok) throw new Error(`The collector answered ${response.status}`);

  const { partialSuccess } = (await response.json()) as {
    partialSuccess?: { rejectedDataPoints?: string | number; errorMessage?: string };
  };
  if (Number(partialSuccess?.rejectedDataPoints ?? 0) > 0) {
    throw new Error(`The collector rejected some data: ${partialSuccess?.errorMessage ?? "no reason given"}`);
  }
}
