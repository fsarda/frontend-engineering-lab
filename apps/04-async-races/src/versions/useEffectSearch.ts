import { useEffect, useState } from "react";
import { NO_RESULTS, toErrorResults, type Search, type SearchResults } from "../searchApi.ts";

/** Naive: shows every response when it arrives, whatever has been typed since. */
export function useEffectSearch(query: string, search: Search): SearchResults {
  const [results, setResults] = useState(NO_RESULTS);

  useEffect(() => {
    if (query === "") {
      setResults(NO_RESULTS);
      return;
    }
    search(query).then(setResults, (error: unknown) => setResults(toErrorResults(query, error)));
  }, [query, search]);

  return results;
}
