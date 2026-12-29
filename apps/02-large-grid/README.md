# 2. Large live grid

A table with 10,000 rows receives 5,000 price changes per second.

## Problem

The table freezes. Even without CPU throttling it runs at about 7 FPS on the test machine. On a slow device (simulated with 4x CPU throttling) it draws one or two frames per second.

## Hypothesis

State in the root component makes every update render all 10,000 rows. Rendering only the rows that change should fix it.

**That is only a small part of it.** With `memo` or one subscription per row, each commit renders about 2,700 rows instead of 10,000, and the table still runs at about 1.6 FPS. A trace explains why: with a subscription per row, the browser spends about twice as long on layout and painting as on JavaScript. Changing any cell makes it lay out a table of 50,000 elements again.

Slow frames also feed themselves. The longer a frame takes, the more prices change before the next one, and the more rows that one has to render.

## Solution

The page lets you combine two independent techniques:

- **Rows in the DOM.** "Visible rows" renders only the rows on screen, plus 10 above and below, with [TanStack Virtual](https://tanstack.com/virtual). Two spacer rows keep the scrollbar the right size.
- **Updates.** Three ways to deliver a price to its row:
  - *Root state:* one `Map` in the grid component.
  - *Root state and `memo`:* the same, but unchanged rows are skipped.
  - *Subscription per row:* prices live in a [store outside React](src/PriceStore.ts), and each row reads its own with `useSyncExternalStore`. The grid does not render on updates.

Every combination gets its data once per frame, through the operator from [case 1](../01-stream-bursts). They differ only in how they render it.

## Result

Median of 5 runs of at least 5 seconds, with 4x CPU throttling. The lowest and highest runs are in brackets.

| Rows in the DOM | Updates | Average FPS | Time in long tasks | Commit | Rows per commit | JS heap |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| All | Root state | 1.4 (1.3–1.5) | 77% | 133.9 ms | 10,000 | 40 MB |
| All | Root state and `memo` | 1.6 (1.2–1.9) | 82% | 79.7 ms | 2,666 | 37 MB |
| All | Subscription per row | 1.6 (1.5–1.7) | 79% | 83.4 ms | 2,768 | 48 MB |
| Visible | Root state | 58.6 (53.7–60.0) | 0% | 4.3 ms | 25 | 6 MB |
| Visible | Root state and `memo` | 59.6 (55.6–60.0) | 0% | 3.4 ms | 0 | 6 MB |
| Visible | Subscription per row | 60.0 (60.0–60.0) | 0% | 0.1 ms | 1 | 4 MB |

**Virtualize first.** It takes the table from about 1.5 to about 60 FPS on its own, whichever way updates arrive, and cuts the DOM from about 50,000 elements to under 200.

**Then subscribe per row, if the page needs the time.** With only visible rows, the frame rate is already fine. Subscriptions reduce the commit from 4.3 to 0.1 ms, which leaves that time for the rest of the page.

"Commit" is the time React spends rendering, not the browser's layout and painting.

**How it was measured.** Production build in headless Chromium 159, on a shared cloud machine (Intel Xeon at 2.30 GHz, no GPU). Compare the versions with each other rather than reading the figures as what a laptop would do. [Raw reports](../../docs/results/02-large-grid.json). To repeat it (about 7 minutes):

```sh
pnpm build
pnpm bench --only large-grid
```

## Trade-offs

- **Find in page stops working** for rows that are not rendered, and so do printing and selecting the whole table. A virtualized table needs its own search and export.
- **Screen readers see only the rendered rows.** `aria-rowcount` and `aria-rowindex` give the real size and position.
- **Fixed row height.** Here every row is 32 px. Rows of different heights have to be measured, which makes scrolling more complex.
- **A store is more code than state.** For a table with few updates, root state with virtualization is simpler and fast enough.
