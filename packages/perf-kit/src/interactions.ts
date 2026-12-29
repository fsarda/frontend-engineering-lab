import type { Recorder } from "./recorder.ts";

/** The shortest interaction that browsers report. */
export const MIN_INTERACTION_MS = 16;

/**
 * Records how long each key press, click or tap takes to show on screen, as
 * `interaction`. INP is the slowest of these on a page with few interactions.
 * Those faster than `MIN_INTERACTION_MS` are not reported at all.
 */
export function observeInteractions(recorder: Recorder): () => void {
  if (!PerformanceObserver.supportedEntryTypes.includes("event")) return () => {};

  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as PerformanceEventTiming[]) {
      // Events such as mouse moves have no interaction ID.
      if (entry.interactionId) recorder.record("interaction", entry.duration);
    }
  });
  observer.observe({ type: "event", durationThreshold: MIN_INTERACTION_MS } as PerformanceObserverInit);
  return () => observer.disconnect();
}
