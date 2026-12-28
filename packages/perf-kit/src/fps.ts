import type { PerfReport } from "./recorder.ts";

interface FrameMeterOptions {
  /** Called on every frame with the time since the previous one, in ms. */
  onFrame(ms: number): void;
  /** Called about once every `windowMs` with the frame rate in that window. */
  onFps(fps: number): void;
  windowMs?: number;
}

/** Measures animation frames. Returns a function that stops it. */
export function startFrameMeter({ onFrame, onFps, windowMs = 500 }: FrameMeterOptions): () => void {
  let frames = 0;
  let windowStart = 0;
  let previous: number | undefined;
  let handle = requestAnimationFrame(tick);

  function tick(now: number) {
    handle = requestAnimationFrame(tick);
    if (previous === undefined) {
      previous = windowStart = now;
      return;
    }
    onFrame(now - previous);
    previous = now;
    frames += 1;

    const elapsed = now - windowStart;
    if (elapsed >= windowMs) {
      onFps((frames * 1000) / elapsed);
      frames = 0;
      windowStart = now;
    }
  }

  // Browsers pause frames in hidden tabs. Start again when the page comes
  // back, so that the pause does not count as one very slow frame.
  function restart() {
    frames = 0;
    previous = undefined;
  }
  document.addEventListener("visibilitychange", restart);

  return () => {
    cancelAnimationFrame(handle);
    document.removeEventListener("visibilitychange", restart);
  };
}

/** Frames per second over the whole report, including time spent frozen. */
export function averageFps({ metrics }: PerfReport): number {
  const frames = metrics.frame;
  return frames && frames.total > 0 ? (frames.count * 1000) / frames.total : 0;
}
