import { expect, test } from "vitest";
import { createInstruments } from "./instruments.ts";
import { createPacer, createPriceWalk } from "./ticks.ts";

test.each([50, 1_000, 10_000])("paces %i messages per second over uneven intervals", (rate) => {
  const messagesDue = createPacer(rate, 0);
  let total = 0;
  for (let now = 0; now <= 2_000; now += now % 3 === 0 ? 4 : 7) total += messagesDue(now);
  total += messagesDue(2_000);

  // Fractions carry over, so floating-point rounding can move one message.
  expect(Math.abs(total - rate * 2)).toBeLessThanOrEqual(1);
});

test("makes up for at most one second after a long pause", () => {
  expect(createPacer(1_000, 0)(60_000)).toBe(1_000);
});

test("the same seed gives the same prices", () => {
  const instruments = createInstruments(20);
  const walk = (seed: number) => {
    const next = createPriceWalk(instruments, seed);
    return Array.from({ length: 100 }, next);
  };
  expect(walk(7)).toEqual(walk(7));
  expect(walk(7)).not.toEqual(walk(8));
});
