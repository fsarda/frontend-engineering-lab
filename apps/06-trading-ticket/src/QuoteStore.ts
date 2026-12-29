import { asyncScheduler, throttleTime, type Observable } from "rxjs";
import type { Quote } from "./market.ts";

/** The shortest time a price stays on screen, so that people can read it before it changes. */
export const PRICE_REFRESH_MS = 500;

/**
 * The price on screen, kept outside React so that only the components that
 * show it render. It follows the live price, a readable number of times per second.
 */
export class QuoteStore {
  readonly #listeners = new Set<() => void>();
  #quote: Quote | undefined;

  readonly get = () => this.#quote;

  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  /**
   * Shows these prices until the returned function is called.
   *
   * It does not use `debounceTime`, which waits for a pause: a busy stock never
   * has one, so its price would never change.
   */
  follow(quotes: Observable<Quote>): () => void {
    this.#set(undefined);
    const subscription = quotes
      // `trailing` makes sure that the last price of a burst is shown.
      .pipe(throttleTime(PRICE_REFRESH_MS, asyncScheduler, { leading: true, trailing: true }))
      .subscribe((quote) => this.#set(quote));
    return () => subscription.unsubscribe();
  }

  #set(quote: Quote | undefined): void {
    if (quote?.bid === this.#quote?.bid && quote?.ask === this.#quote?.ask) return;
    this.#quote = quote;
    this.#listeners.forEach((listener) => listener());
  }
}
