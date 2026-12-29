import { CLSThresholds, INPThresholds, LCPThresholds, onCLS, onINP, onLCP } from "web-vitals";
import type { Recorder } from "./recorder.ts";
import type { VisitCollector } from "./visits.ts";

/** Per vital: the highest value rated good, and the lowest rated poor. */
export const VITAL_THRESHOLDS = { LCP: LCPThresholds, INP: INPThresholds, CLS: CLSThresholds };

/** Entry type to metric name. */
const MAIN_THREAD_ENTRIES = {
  longtask: "long-task",
  "long-animation-frame": "long-animation-frame",
} as const;

/**
 * Records main-thread blocks of 50 ms or more. Browsers without an entry type
 * skip it, so a missing metric means "not supported or none seen", not zero.
 */
export function observeMainThread(recorder: Recorder): () => void {
  const observers = Object.entries(MAIN_THREAD_ENTRIES)
    .filter(([type]) => PerformanceObserver.supportedEntryTypes.includes(type))
    .map(([type, metric]) => {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) recorder.record(metric, entry.duration);
      });
      observer.observe({ type });
      return observer;
    });

  return () => observers.forEach((observer) => observer.disconnect());
}

interface LongAnimationFrame extends PerformanceEntry {
  scripts: { duration: number; invoker: string; sourceURL: string; sourceFunctionName: string }[];
}

/** Keeps the slowest frames of a visit, with the script that took longest in each. */
export function observeSlowFrames(visit: VisitCollector): () => void {
  if (!PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")) return () => {};

  const observer = new PerformanceObserver((list) => {
    for (const { duration, scripts } of list.getEntries() as LongAnimationFrame[]) {
      const slowest = [...scripts].sort((a, b) => b.duration - a.duration)[0];
      const file = slowest?.sourceURL.split("/").at(-1) ?? "";
      visit.addSlowFrame({
        durationMs: duration,
        invoker: slowest?.invoker ?? "",
        source: [file, slowest?.sourceFunctionName].filter(Boolean).join(" "),
      });
    }
  });
  observer.observe({ type: "long-animation-frame" });
  return () => observer.disconnect();
}

/**
 * Records Core Web Vitals. Each one is reported when its value is final,
 * usually when the page is hidden. web-vitals has no way to unsubscribe, so
 * call this once per page.
 */
export function observeWebVitals(recorder: Recorder, visit?: VisitCollector): void {
  for (const observe of [onCLS, onINP, onLCP]) {
    observe(({ name, value }) => {
      recorder.record(name, value);
      visit?.setVital(name, value);
    });
  }
}
