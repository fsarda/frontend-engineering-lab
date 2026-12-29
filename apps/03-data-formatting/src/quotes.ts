import { createInstruments, createRandom } from "@lab/data-sim";
import type { Quote } from "./formatters.ts";

/** Creates quotes at their opening price, with quantities between 1 and 10,000. */
export function createQuotes(count: number): Quote[] {
  const random = createRandom(2);
  const updatedAt = Date.now();
  return createInstruments(count).map(({ id, price }) => ({
    id,
    open: price,
    price,
    quantity: 1 + Math.floor(random() * 10_000),
    updatedAt,
  }));
}
