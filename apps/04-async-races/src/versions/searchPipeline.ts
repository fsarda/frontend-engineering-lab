import {
  catchError,
  debounceTime,
  defer,
  distinctUntilChanged,
  Observable,
  of,
  retry,
  switchMap,
  timer,
  type OperatorFunction,
} from "rxjs";
import { NO_RESULTS, toErrorResults, type Search, type SearchResults } from "../searchApi.ts";

export const DEBOUNCE_MS = 250;
const RETRIES = 2;
const FIRST_RETRY_MS = 200;

/** Turns what the user types into results, one request at a time. */
export function searchPipeline(search: (query: string) => Observable<SearchResults>): OperatorFunction<string, SearchResults> {
  return (queries) =>
    queries.pipe(
      debounceTime(DEBOUNCE_MS),
      distinctUntilChanged(),
      switchMap((query) =>
        query === ""
          ? of(NO_RESULTS)
          : defer(() => search(query)).pipe(
              retry({ count: RETRIES, delay: (_error, attempt) => timer(FIRST_RETRY_MS * 2 ** (attempt - 1)) }),
              // Inside switchMap, so that a failed search does not end the stream.
              catchError((error: unknown) => of(toErrorResults(query, error))),
            ),
      ),
    );
}

/** Adapts a promise-based search. Unsubscribing cancels the request. */
export function toObservable(search: Search): (query: string) => Observable<SearchResults> {
  return (query) =>
    new Observable((subscriber) => {
      const controller = new AbortController();
      search(query, controller.signal).then(
        (results) => {
          subscriber.next(results);
          subscriber.complete();
        },
        (error: unknown) => subscriber.error(error),
      );
      return () => controller.abort();
    });
}
