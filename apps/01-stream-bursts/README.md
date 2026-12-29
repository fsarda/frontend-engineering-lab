# 1. Stream bursts

A price feed sends thousands of messages per second to a board of 300 instruments.

## Problem

On a slow device (simulated here with 4x CPU throttling), the page stutters from about 5,000 messages per second. At 10,000 it nearly freezes, and prices appear about a third of a second late.

## Hypothesis

`setState` on every message makes React render thousands of times per second, far more often than the screen can show.

**This turned out to be wrong.** React already groups updates that arrive close together: at 10,000 messages per second, the naive version commits only about 5 times per second. A CPU profile shows where the time goes instead. About half of it is spent in the state updater, which copies a 300-entry `Map` for every message to add one price. That work grows with the message rate, whether or not React renders.

## Solution

Do the per-message work outside React, and make it as small as possible.

[`conflateByKey`](../../packages/streams/src/conflate.ts) keeps the latest price per instrument in a mutable `Map` and releases it once per animation frame (`auditTime` with `animationFrameScheduler`). React then gets one update per frame, with only the prices that changed.

Two details matter:

- **`flushSync` inside the frame.** Without it, React renders in a later task, after the frame has been painted, and every price arrives a frame late.
- **One value per key, not a buffer.** `bufferTime` would also group messages, but frames stop in a hidden tab while messages keep arriving. A buffer would grow without limit; this map cannot exceed 300 entries.

Both versions render the same [`PriceBoard`](src/PriceBoard.tsx). Only [the subscription](src/usePrices.ts) differs.

## Result

Median of 5 runs of 5 seconds, with 4x CPU throttling. The lowest and highest runs are in brackets.

| Messages/s | Version | Average FPS | Time in long tasks | Data to DOM |
| ---: | --- | ---: | ---: | ---: |
| 1,000 | Naive | 52 (39–57) | 0% | 26 ms |
| 1,000 | Optimized | 50 (44–57) | 0% | 23 ms |
| 5,000 | Naive | 19 (15–26) | 4% | 92 ms |
| 5,000 | Optimized | 30 (27–38) | 6% | 36 ms |
| 10,000 | Naive | 6 (5–7) | 60% | 369 ms |
| 10,000 | Optimized | 26 (16–39) | 4% | 47 ms |

"Data to DOM" is the age of the oldest price in an update when it reaches the DOM. Painting comes after that.

At 10,000 messages per second the frame rate is about four times higher and prices arrive about eight times sooner. At 1,000 there is no meaningful difference, so the simpler version is the better choice there.

**How it was measured.** Production build in headless Chromium 159, 4x CPU throttling, on a shared cloud machine (Intel Xeon at 2.30 GHz, no GPU). Runs on it vary a lot, as the ranges show, so compare the two versions with each other rather than reading the figures as what a laptop would do. [Raw reports](../../docs/results/01-stream-bursts.json). To repeat it:

```sh
pnpm build
pnpm bench --only stream-bursts
```

## Trade-offs

- **A fast computer may not need it.** Without throttling, a quick check on the same machine showed both versions at 60 FPS, even at 10,000 messages per second. The naive version was also fresher there (about 2 ms from data to DOM, against 16 ms), because it does not wait for the next frame. The optimization is for slower devices and for pages with other work to do.
- **Intermediate prices are never shown.** That is right for a price board and wrong for a trade log, or for anything that adds up every message.
- **`flushSync` gives up React's scheduling.** A slow render now blocks the frame, so the board has to stay cheap to render.
- **It does not reach 60 FPS at 10,000 messages per second.** Receiving each message still costs main-thread time, and all 300 cells render on every update. The next steps would be to conflate in a Web Worker and to render only the cells that change, which is [case 2](../02-large-grid).
