import type { Observable } from "rxjs";
import { TestScheduler } from "rxjs/testing";
import { expect, test } from "vitest";
import { searchPipeline as createPipeline } from "./searchPipeline.ts";

interface SearchResults {
  query: string;
  companies: string[];
  error?: string;
}
const NO_RESULTS: SearchResults = { query: "", companies: [] };

const searchPipeline = (search: (query: string) => Observable<SearchResults>) =>
  createPipeline({
    search,
    empty: NO_RESULTS,
    toErrorResults: (query, error) => ({ query, companies: [], error: (error as Error).message }),
  });

const a: SearchResults = { query: "a", companies: [] };
const b: SearchResults = { query: "b", companies: [] };

function run(assertions: Parameters<TestScheduler["run"]>[0]) {
  new TestScheduler((actual, expected) => expect(actual).toEqual(expected)).run(assertions);
}

test("waits for a pause in typing and searches once", () => {
  run(({ hot, cold, expectObservable }) => {
    const searched: string[] = [];
    const search = (query: string) => {
      searched.push(query);
      return cold("10ms (b|)", { b });
    };
    expectObservable(hot("a 99ms b", { a: "a", b: "b" }).pipe(searchPipeline(search))).toBe("360ms b", { b });
    queueMicrotask(() => expect(searched).toEqual(["b"]));
  });
});

test("cancels a slow search when the query changes", () => {
  run(({ hot, cold, expectObservable, expectSubscriptions }) => {
    const slow = cold("900ms (a|)", { a });
    const fast = cold("10ms (b|)", { b });
    const search = (query: string) => (query === "a" ? slow : fast);

    expectObservable(hot("a 499ms b", { a: "a", b: "b" }).pipe(searchPipeline(search))).toBe("760ms b", { b });
    expectSubscriptions(slow.subscriptions).toBe("250ms ^ 499ms !");
  });
});

test("retries with increasing delays, then shows the error and keeps working", () => {
  run(({ hot, cold, expectObservable }) => {
    const search = (query: string): Observable<SearchResults> =>
      query === "a" ? cold("#", {}, new Error("503")) : cold("(b|)", { b });

    // 250 ms of debounce, then retries after 200 and 400 ms.
    expectObservable(hot("a 1999ms b", { a: "a", b: "b" }).pipe(searchPipeline(search))).toBe("850ms e 1399ms b", {
      e: { query: "a", companies: [], error: "503" },
      b,
    });
  });
});

test("clears the results without a request", () => {
  run(({ hot, expectObservable }) => {
    const search = (): Observable<SearchResults> => {
      throw new Error("Should not search");
    };
    expectObservable(hot("a", { a: "" }).pipe(searchPipeline(search))).toBe("250ms n", { n: NO_RESULTS });
  });
});
