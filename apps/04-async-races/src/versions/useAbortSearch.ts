import { useEffect, useState } from "react";
import { NO_RESULTS, toErrorResults, type Search, type SearchResults } from "../searchApi.ts";

/** Cancels the previous request when the query changes. */
export function useAbortSearch(query: string, search: Search): SearchResults {
  const [results, setResults] = useState(NO_RESULTS);

  useEffect(() => {
    if (query === "") {
      setResults(NO_RESULTS);
      return;
    }
    const controller = new AbortController();
    search(query, controller.signal).then(setResults, (error: unknown) => {
      if (!controller.signal.aborted) setResults(toErrorResults(query, error));
    });
    return () => controller.abort();
  }, [query, search]);

  return results;
}
