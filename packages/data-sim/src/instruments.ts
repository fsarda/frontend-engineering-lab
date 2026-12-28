import { createRandom } from "./random.ts";

export interface Instrument {
  id: string;
  price: number;
}

/** Creates `count` instruments with starting prices between 10 and 510. */
export function createInstruments(count: number, seed = 1): Instrument[] {
  const random = createRandom(seed);
  return Array.from({ length: count }, (_, index) => ({
    id: `SYM${String(index).padStart(5, "0")}`,
    price: Math.round((10 + random() * 500) * 100) / 100,
  }));
}
