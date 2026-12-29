import { startTransition, useEffect, useState } from "react";
import { NO_RESULTS, toErrorResults, type Search, type SearchResults } from "../searchApi.ts";

/** Runs each search in a transition, so that rendering the results does not block typing. */
export function useTransitionSearch(query: string, search: Search): SearchResults {
  const [results, setResults] = useState(NO_RESULTS);

  useEffect(() => {
    startTransition(async () => {
      const next =
        query === "" ? NO_RESULTS : await search(query).catch((error: unknown) => toErrorResults(query, error));
      // React does not track updates after an await, so they need their own transition.
      startTransition(() => setResults(next));
    });
  }, [query, search]);

  return results;
}
