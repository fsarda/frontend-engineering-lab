export interface Quote {
  id: string;
  open: number;
  price: number;
  quantity: number;
  /** Milliseconds since the Unix epoch. */
  updatedAt: number;
}

export interface FormattedQuote {
  id: string;
  price: string;
  change: string;
  value: string;
  updatedAt: string;
}

export interface Formatters {
  price: Intl.NumberFormat;
  change: Intl.NumberFormat;
  value: Intl.NumberFormat;
  time: Intl.DateTimeFormat;
}

export const PRICE_OPTIONS = { style: "currency", currency: "EUR" } satisfies Intl.NumberFormatOptions;
export const CHANGE_OPTIONS = {
  style: "percent",
  minimumFractionDigits: 2,
  signDisplay: "exceptZero",
} satisfies Intl.NumberFormatOptions;
export const VALUE_OPTIONS = { ...PRICE_OPTIONS, notation: "compact" } satisfies Intl.NumberFormatOptions;
export const TIME_OPTIONS = { timeStyle: "medium" } satisfies Intl.DateTimeFormatOptions;

export function createFormatters(locale: string): Formatters {
  return {
    price: new Intl.NumberFormat(locale, PRICE_OPTIONS),
    change: new Intl.NumberFormat(locale, CHANGE_OPTIONS),
    value: new Intl.NumberFormat(locale, VALUE_OPTIONS),
    time: new Intl.DateTimeFormat(locale, TIME_OPTIONS),
  };
}

const cache = new Map<string, Formatters>();

/**
 * Returns the same formatters every time for a locale. The options are fixed,
 * so the locale is the whole cache key. A general cache would have to turn an
 * options object into a key on every call, which costs time as well.
 */
export function getFormatters(locale: string): Formatters {
  let formatters = cache.get(locale);
  if (!formatters) cache.set(locale, (formatters = createFormatters(locale)));
  return formatters;
}

export function formatQuote(quote: Quote, { price, change, value, time }: Formatters): FormattedQuote {
  return {
    id: quote.id,
    price: price.format(quote.price),
    change: change.format(quote.price / quote.open - 1),
    value: value.format(quote.price * quote.quantity),
    updatedAt: time.format(quote.updatedAt),
  };
}
