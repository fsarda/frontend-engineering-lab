import type { Instrument } from "@lab/data-sim";

type Listener = () => void;

/**
 * Current prices, kept outside React. Each listener follows one instrument,
 * so a change only reaches the row that shows it.
 */
export class PriceStore {
  readonly #prices: Map<string, number>;
  readonly #listeners = new Map<string, Set<Listener>>();

  constructor(instruments: readonly Instrument[]) {
    this.#prices = new Map(instruments.map(({ id, price }) => [id, price]));
  }

  get(id: string): number {
    const price = this.#prices.get(id);
    if (price === undefined) throw new Error(`Unknown instrument: ${id}`);
    return price;
  }

  update(changes: Iterable<Instrument>): void {
    const changed: string[] = [];
    for (const { id, price } of changes) {
      if (this.#prices.get(id) === price) continue;
      this.#prices.set(id, price);
      changed.push(id);
    }
    // Notify once every price is in place, so listeners see a consistent state.
    for (const id of changed) this.#listeners.get(id)?.forEach((listener) => listener());
  }

  subscribe(id: string, listener: Listener): () => void {
    let listeners = this.#listeners.get(id);
    if (!listeners) this.#listeners.set(id, (listeners = new Set()));
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) this.#listeners.delete(id);
    };
  }
}
