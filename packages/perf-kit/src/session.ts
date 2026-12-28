import { startFrameMeter } from "./fps.ts";
import { observeMainThread, observeWebVitals } from "./observers.ts";
import { mountOverlay } from "./overlay.ts";
import { createRecorder, type Recorder } from "./recorder.ts";

export interface PerfSession {
  recorder: Recorder;
  stop(): void;
}

declare global {
  interface Window {
    /** Lets the Playwright benchmarks read results from the page. */
    __PERF__?: Recorder;
  }
}

/** Turns on every measurement for a page. Call it once, before rendering. */
export function startSession(): PerfSession {
  const recorder = createRecorder();
  const overlay = mountOverlay();
  const stopFrames = startFrameMeter({
    onFrame: (ms) => recorder.record("frame", ms),
    onFps: (fps) => overlay.setFps(fps),
  });
  const stopMainThread = observeMainThread(recorder);
  observeWebVitals(recorder);
  window.__PERF__ = recorder;

  return {
    recorder,
    stop() {
      stopFrames();
      stopMainThread();
      overlay.remove();
      delete window.__PERF__;
    },
  };
}
