# 4. Async races

A search box over 10,000 companies. The simulated service answers short queries more slowly than long ones, because they match more.

## Problem

Type "copper" without stopping. The right results appear, and about half a second later the results for "c" replace them. The box says "copper" and the list shows something else.

## Hypothesis

`fetch` in `useEffect` without cancellation shows every response when it arrives. The request for "c" takes 1,150 ms and the one for "copper" takes 150 ms, so the oldest one wins.

This holds: in the naive version, the search for "copper" ended with the wrong results in all 5 runs.

## Versions

| Version | How it handles a new query |
| --- | --- |
| [Naive effect](src/versions/useEffectSearch.ts) | Sends a request and shows whatever arrives |
| [Effect with abort](src/versions/useAbortSearch.ts) | Cancels the previous request in the effect's cleanup |
| [`useTransition`](src/versions/useTransitionSearch.ts) | Searches inside an async `startTransition` |
| [`useDeferredValue`](src/versions/useDeferredSearch.ts) | Reads the results of the deferred query with `use` and `<Suspense>` |
| [RxJS](../../packages/streams/src/searchPipeline.ts) | `debounceTime`, `distinctUntilChanged` and `switchMap`, with retries |
| [RxJS and transition](src/versions/useRxSearch.ts) | The same, and shows the results in a transition |

## Result

Each run types "copper", waits, clears the box and types "northern copper", with 120 ms between keys. Median of 5 runs with 4x CPU throttling. The lowest and highest runs are in brackets.

| Version | Ends with wrong results | Requests | Time to results | Slowest key press |
| --- | ---: | ---: | ---: | ---: |
| Naive effect | 1 of 2 | 20 | 189 ms | 120 ms (64–200) |
| Effect with abort | 0 of 2 | 20 | 175 ms | 32 ms (24–40) |
| `useTransition` | **1 of 2** | 20 | 181 ms | 32 ms (24–56) |
| `useDeferredValue` | 0 of 2 | 20 | 194 ms | 32 ms (24–48) |
| RxJS | 0 of 2 | **2** | 483 ms | 24 ms (24–56) |
| RxJS and transition | 0 of 2 | **2** | 477 ms | 32 ms (24–56) |

"Time to results" counts from the last key press until the right results are in the DOM, even if wrong ones replace them later. "Slowest key press" is the time until the screen changes, which is what INP measures.

**Cancelling is enough to fix the race.** An `AbortController` in the cleanup takes three more lines and no library.

**`useTransition` does not fix it.** Transitions control when React renders, not which response wins. The page stays responsive and still ends with the wrong results.

**`useDeferredValue` with `use` does fix it**, because the results belong to a query rather than to the moment they arrive. It does not save any requests.

**RxJS is worth it when requests matter.** It sends 2 instead of 20, and adds retries in one operator. The price is the 250 ms wait before each search.

**Adding a transition to RxJS made no measurable difference here**, because results no longer arrive while the user is typing.

**How it was measured.** Production build in headless Chromium 159, on a shared cloud machine (Intel Xeon at 2.30 GHz, no GPU). [Raw reports](../../docs/results/04-async-races.json). To repeat it (about 5 minutes):

```sh
pnpm build
pnpm bench --only async-races --ms 2500
```

## Which one to use

- **A data library**, if the app already has one. TanStack Query and similar ones key results by query, as the `useDeferredValue` version does, and also handle caching.
- **An effect with abort**, for a single search box against a cheap service.
- **RxJS**, when requests are expensive, or when the search is part of a larger stream: retries, polling or a live feed.

## Trade-offs

- **Debouncing slows down every search**, including those that would have been fast.
- **Retries hide failures for a while.** With "Fails 1 in 4 times", the RxJS version recovers and the others show an error. Retries should be few and spaced out, so that they do not overload a service that is already failing.
- **After a failed search, typing the same text again does not repeat it**, because `distinctUntilChanged` ignores it. A real search box needs a retry button.
- **The `useDeferredValue` version keeps every result in memory** and never refreshes it.
