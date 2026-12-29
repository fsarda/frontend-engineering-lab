import { startFrameMeter } from "./fps.ts";
import { observeInteractions } from "./interactions.ts";
import { observeMainThread, observeSlowFrames, observeWebVitals } from "./observers.ts";
import { mountOverlay } from "./overlay.ts";
import { createRecorder, type Recorder } from "./recorder.ts";
import { createVisitCollector, type VisitCollector, type VisitOptions } from "./visits.ts";

export interface PerfSession {
  recorder: Recorder;
  /** Saves what this page measures, for the panel of case 5. */
  visit?: VisitCollector;
  stop(): void;
}

declare global {
  interface Window {
    /** Lets the Playwright benchmarks read results from the page. */
    __PERF__?: Recorder;
  }
}

/**
 * Turns on every measurement for a page. Call it once, before rendering.
 *
 * @param visitOptions Pass them to also save the visit in this browser.
 */
export function startSession(visitOptions: VisitOptions): PerfSession & { visit: VisitCollector };
export function startSession(): PerfSession;
export function startSession(visitOptions?: VisitOptions): PerfSession {
  const visit = visitOptions && createVisitCollector(visitOptions, localStorage);
  const recorder = createRecorder(visit?.add);
  const overlay = mountOverlay();
  const stopFrames = startFrameMeter({
    onFrame: (ms) => recorder.record("frame", ms),
    onFps: (fps) => overlay.setFps(fps),
  });
  const stopMainThread = observeMainThread(recorder);
  const stopInteractions = observeInteractions(recorder);
  const stopSlowFrames = visit && observeSlowFrames(visit);
  observeWebVitals(recorder, visit);
  const saveWhenHidden = () => {
    if (document.visibilityState === "hidden") visit?.save();
  };
  document.addEventListener("visibilitychange", saveWhenHidden);
  window.__PERF__ = recorder;

  return {
    recorder,
    visit,
    stop() {
      visit?.stop();
      stopSlowFrames?.();
      document.removeEventListener("visibilitychange", saveWhenHidden);
      stopFrames();
      stopMainThread();
      stopInteractions();
      overlay.remove();
      delete window.__PERF__;
    },
  };
}
