import type { Instrument } from "./instruments.ts";
import { createRandom } from "./random.ts";

/** Longest pause made up for afterwards, so a suspended laptop does not wake up to a huge burst. */
const MAX_CATCH_UP_MS = 1000;

/** Returns a function that says how many messages are due since it was last called. */
export function createPacer(messagesPerSecond: number, startedAt: number): (now: number) => number {
  let last = startedAt;
  let owed = 0;
  return (now) => {
    owed += (Math.min(now - last, MAX_CATCH_UP_MS) * messagesPerSecond) / 1000;
    last = now;
    const due = Math.floor(owed);
    owed -= due;
    return due;
  };
}

/** Returns a function that moves the price of a random instrument by up to `maxMove`. */
export function createPriceWalk(
  instruments: readonly Instrument[],
  seed: number,
  maxMove = 0.001,
): () => Instrument {
  const random = createRandom(seed);
  const prices = instruments.map(({ price }) => price);
  return () => {
    const index = Math.floor(random() * instruments.length);
    const price = Math.max(0.01, prices[index]! * (1 + (random() - 0.5) * 2 * maxMove));
    prices[index] = price;
    return { id: instruments[index]!.id, price: Math.round(price * 100) / 100 };
  };
}
