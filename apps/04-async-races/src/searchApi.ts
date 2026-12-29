import { createCatalog, type Company } from "@lab/data-sim";
import type { Recorder } from "@lab/perf-kit";

export interface SearchResults {
  /** The query these results answer. */
  query: string;
  companies: readonly Company[];
  error?: string;
}

export const NO_RESULTS: SearchResults = { query: "", companies: [] };

export type Search = (query: string, signal?: AbortSignal) => Promise<SearchResults>;

const MAX_RESULTS = 1_000;
const catalog = createCatalog(10_000).map((company) => ({ company, text: company.name.toLowerCase() }));

/** Short queries match more, so they take longer. That is what lets an old response arrive last. */
export function latency(query: string): number {
  return Math.max(150, 1_400 - query.length * 250);
}

interface Options {
  recorder: Recorder;
  /** Makes every nth request fail. 0 means none. */
  failEvery: number;
}

/** A search endpoint that runs in the page, with the delays and errors of a real one. */
export function createSearchApi({ recorder, failEvery }: Options): Search {
  let requests = 0;

  return (query, signal) =>
    new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      requests += 1;
      const fails = failEvery > 0 && requests % failEvery === 0;
      recorder.record("request", 1);

      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", cancel);
        if (fails) {
          reject(new Error("503 Service Unavailable"));
          return;
        }
        const text = query.toLowerCase();
        const matches = catalog.filter((entry) => entry.text.includes(text)).slice(0, MAX_RESULTS);
        resolve({ query, companies: matches.map(({ company }) => company) });
      }, latency(query));

      function cancel() {
        clearTimeout(timer);
        recorder.record("cancelled", 1);
        reject(signal!.reason);
      }
      signal?.addEventListener("abort", cancel, { once: true });
    });
}

export function toErrorResults(query: string, error: unknown): SearchResults {
  return { query, companies: [], error: error instanceof Error ? error.message : String(error) };
}
