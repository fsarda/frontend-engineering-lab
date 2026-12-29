import type { Recorder } from "@lab/perf-kit";

/** How long after the last key press the results are checked. Every response has arrived by then. */
const SETTLED_MS = 2_000;

/** Watches what the user types and sees, to count the mistakes a race causes. */
export class SearchMonitor {
  readonly #recorder: Recorder;
  /** When each query was last typed, as a sequence number. */
  readonly #typedAt = new Map<string, number>();
  #sequence = 0;
  #typed = "";
  #lastKeyPress = 0;
  #shown = "";
  #latestShown = 0;
  #settled: ReturnType<typeof setTimeout> | undefined;

  constructor(recorder: Recorder) {
    this.#recorder = recorder;
  }

  typed(query: string): void {
    this.#sequence += 1;
    this.#typedAt.set(query, this.#sequence);
    this.#typed = query;
    this.#lastKeyPress = performance.now();

    clearTimeout(this.#settled);
    if (query === "") return;
    this.#settled = setTimeout(() => {
      this.#recorder.record("wrong-when-settled", this.#shown === this.#typed ? 0 : 1);
    }, SETTLED_MS);
  }

  shown(query: string): void {
    this.#shown = query;
    const typedAt = this.#typedAt.get(query) ?? 0;
    if (typedAt < this.#latestShown) this.#recorder.record("out-of-order", 1);
    this.#latestShown = typedAt;
    if (query !== "" && query === this.#typed) this.#recorder.measureSince("time-to-results", this.#lastKeyPress);
  }

  stop(): void {
    clearTimeout(this.#settled);
  }
}
