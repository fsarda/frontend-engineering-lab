import { Observable } from "rxjs";
import type { Instrument } from "./instruments.ts";
import { createRandom } from "./random.ts";

export interface PriceTick {
  id: string;
  price: number;
  /** `performance.now()` when the tick was sent, to measure data-to-screen latency. */
  sentAt: number;
}

export interface PriceFeedOptions {
  instruments: readonly Instrument[];
  messagesPerSecond: number;
  seed?: number;
}

const INTERVAL_MS = 10;
/** Longest pause made up for afterwards, so a background tab does not return to a huge burst. */
const MAX_CATCH_UP_MS = 1000;

/**
 * Simulates a market data socket. Each subscription starts its own feed, and
 * each message is a separate emission.
 *
 * Timers cannot fire thousands of times per second, so messages go out in
 * small groups every 10 ms. After a blocked main thread, the feed sends what
 * it owes, as a socket would deliver its queued messages.
 */
export function priceFeed({ instruments, messagesPerSecond, seed = 1 }: PriceFeedOptions): Observable<PriceTick> {
  return new Observable((subscriber) => {
    if (instruments.length === 0 || messagesPerSecond <= 0) {
      subscriber.complete();
      return;
    }

    const random = createRandom(seed);
    const prices = instruments.map(({ price }) => price);
    let last = performance.now();
    let owed = 0;

    const timer = setInterval(() => {
      const now = performance.now();
      owed += (Math.min(now - last, MAX_CATCH_UP_MS) * messagesPerSecond) / 1000;
      last = now;

      // Stop mid-group if a subscriber unsubscribes while handling a message.
      for (; owed >= 1 && !subscriber.closed; owed -= 1) {
        const index = Math.floor(random() * instruments.length);
        const change = 1 + (random() - 0.5) * 0.002;
        const price = Math.max(0.01, (prices[index] ?? 0) * change);
        prices[index] = price;
        subscriber.next({
          id: instruments[index]!.id,
          price: Math.round(price * 100) / 100,
          sentAt: now,
        });
      }
    }, INTERVAL_MS);

    return () => clearInterval(timer);
  });
}
