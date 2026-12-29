import type { PriceFeedOptions, PriceTick } from "./price-feed.ts";
import { createPacer, createPriceWalk } from "./ticks.ts";

const INTERVAL_MS = 4;

self.addEventListener("message", ({ data }: MessageEvent<Required<PriceFeedOptions>>) => {
  const nextPrice = createPriceWalk(data.instruments, data.seed, data.maxMove);
  const messagesDue = createPacer(data.messagesPerSecond, performance.now());

  setInterval(() => {
    const now = performance.now();
    // The page and the worker have different clocks, so send wall-clock time.
    const sentAt = performance.timeOrigin + now;
    for (let due = messagesDue(now); due > 0; due -= 1) {
      self.postMessage({ ...nextPrice(), sentAt } satisfies PriceTick);
    }
  }, INTERVAL_MS);
});
