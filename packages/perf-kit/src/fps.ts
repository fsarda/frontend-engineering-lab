/**
 * Counts animation frames and reports frames per second about once every
 * `windowMs`. Returns a function that stops it.
 */
export function startFpsMeter(onSample: (fps: number) => void, windowMs = 500): () => void {
  let frames = 0;
  let windowStart: number | undefined;
  let handle = requestAnimationFrame(tick);

  function tick(now: number) {
    handle = requestAnimationFrame(tick);
    if (windowStart === undefined) {
      windowStart = now;
      return;
    }
    frames += 1;
    const elapsed = now - windowStart;
    if (elapsed >= windowMs) {
      onSample((frames * 1000) / elapsed);
      frames = 0;
      windowStart = now;
    }
  }

  // Browsers pause frames in hidden tabs. Start a new window when the page
  // comes back, so that the pause does not count as one very slow frame.
  function restart() {
    frames = 0;
    windowStart = undefined;
  }
  document.addEventListener("visibilitychange", restart);

  return () => {
    cancelAnimationFrame(handle);
    document.removeEventListener("visibilitychange", restart);
  };
}
