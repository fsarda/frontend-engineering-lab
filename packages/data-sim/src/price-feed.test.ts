import { take } from "rxjs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createInstruments } from "./instruments.ts";
import { priceFeed, type PriceTick } from "./price-feed.ts";

const instruments = createInstruments(20);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance"] });
});
afterEach(() => vi.useRealTimers());

function collect(messagesPerSecond: number, ms: number, seed?: number) {
  const ticks: PriceTick[] = [];
  const subscription = priceFeed({ instruments, messagesPerSecond, seed }).subscribe((tick) => ticks.push(tick));
  vi.advanceTimersByTime(ms);
  subscription.unsubscribe();
  return ticks;
}

test.each([50, 1_000, 10_000])("sends %i messages per second", (rate) => {
  const { length } = collect(rate, 2_000);
  // Fractions of a message carry over, so rounding can move one message.
  expect(Math.abs(length - rate * 2)).toBeLessThanOrEqual(1);
});

test("the same seed gives the same prices", () => {
  const values = (seed: number) => collect(1_000, 100, seed).map(({ id, price }) => [id, price]);
  expect(values(7)).toEqual(values(7));
  expect(values(7)).not.toEqual(values(8));
});

test("stops exactly when a subscriber has had enough", () => {
  const ticks: PriceTick[] = [];
  priceFeed({ instruments, messagesPerSecond: 10_000 })
    .pipe(take(5))
    .subscribe((tick) => ticks.push(tick));
  vi.advanceTimersByTime(100);

  expect(ticks).toHaveLength(5);
  expect(vi.getTimerCount()).toBe(0);
});

test("completes when there is nothing to send", () => {
  const complete = vi.fn();
  priceFeed({ instruments: [], messagesPerSecond: 100 }).subscribe({ complete });
  expect(complete).toHaveBeenCalledOnce();
});
