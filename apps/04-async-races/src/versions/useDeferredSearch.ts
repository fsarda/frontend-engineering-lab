import { use, useDeferredValue, useState } from "react";
import { NO_RESULTS, toErrorResults, type Search, type SearchResults } from "../searchApi.ts";

/**
 * Reads the results of the deferred query with `use`. Results belong to a
 * query, not to the moment they arrive, so an old response cannot replace a
 * newer one. Must be rendered inside `<Suspense>`.
 */
export function useDeferredSearch(query: string, search: Search): SearchResults {
  // `use` needs the same promise on every render, so each query keeps its own.
  const [requests] = useState(() => new Map<string, Promise<SearchResults>>());
  const deferredQuery = useDeferredValue(query);
  if (deferredQuery === "") return NO_RESULTS;

  let request = requests.get(deferredQuery);
  if (!request) {
    request = search(deferredQuery).catch((error: unknown) => toErrorResults(deferredQuery, error));
    requests.set(deferredQuery, request);
  }
  return use(request);
}
