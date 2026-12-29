import { searchPipeline, toObservable } from "@lab/streams";
import { startTransition, useEffect, useState } from "react";
import { Subject } from "rxjs";
import { NO_RESULTS, toErrorResults, type Search, type SearchResults } from "../searchApi.ts";

function useRxResults(query: string, search: Search, show: (update: () => void) => void): SearchResults {
  const [queries] = useState(() => new Subject<string>());
  const [results, setResults] = useState(NO_RESULTS);

  useEffect(() => {
    const subscription = queries
      .pipe(searchPipeline({ search: toObservable(search), empty: NO_RESULTS, toErrorResults }))
      .subscribe((next) => show(() => setResults(next)));
    return () => subscription.unsubscribe();
  }, [queries, search, show]);

  // After the effect above, so that the first query has a subscriber.
  useEffect(() => queries.next(query), [queries, query]);

  return results;
}

const immediately = (update: () => void) => update();

/** Waits for a pause in typing, keeps only the latest request, and retries failures. */
export function useRxSearch(query: string, search: Search): SearchResults {
  return useRxResults(query, search, immediately);
}

/** The same, and rendering the results does not block typing. */
export function useRxTransitionSearch(query: string, search: Search): SearchResults {
  return useRxResults(query, search, startTransition);
}
