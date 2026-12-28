import { onCLS, onINP, onLCP } from "web-vitals";
import type { Recorder } from "./recorder.ts";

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

/**
 * Records Core Web Vitals. Each one is reported when its value is final,
 * usually when the page is hidden. web-vitals has no way to unsubscribe, so
 * call this once per page.
 */
export function observeWebVitals(recorder: Recorder): void {
  onCLS(({ value }) => recorder.record("CLS", value));
  onINP(({ value }) => recorder.record("INP", value));
  onLCP(({ value }) => recorder.record("LCP", value));
}
