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

export const DEBOUNCE_MS = 250;
const RETRIES = 2;
const FIRST_RETRY_MS = 200;

interface SearchOptions<T> {
  search(query: string): Observable<T>;
  /** Shown for an empty query, without a request. */
  empty: T;
  /** Turns a search that failed after its retries into a result. */
  toErrorResults(query: string, error: unknown): T;
}

/** Turns what the user types into results, one request at a time. */
export function searchPipeline<T>({ search, empty, toErrorResults }: SearchOptions<T>): OperatorFunction<string, T> {
  return (queries) =>
    queries.pipe(
      debounceTime(DEBOUNCE_MS),
      distinctUntilChanged(),
      switchMap((query) =>
        query === ""
          ? of(empty)
          : defer(() => search(query)).pipe(
              retry({ count: RETRIES, delay: (_error, attempt) => timer(FIRST_RETRY_MS * 2 ** (attempt - 1)) }),
              // Inside switchMap, so that a failed search does not end the stream.
              catchError((error: unknown) => of(toErrorResults(query, error))),
            ),
      ),
    );
}

/** Adapts a promise-based search. Unsubscribing cancels the request. */
export function toObservable<T>(search: (query: string, signal: AbortSignal) => Promise<T>): (query: string) => Observable<T> {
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
