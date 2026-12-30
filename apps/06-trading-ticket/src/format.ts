import { parseQuantity, type Order } from "./orders.ts";

export function createFormatters() {
  return {
    price: new Intl.NumberFormat("en", { style: "currency", currency: "EUR" }),
    /** With a sign: a gain or a loss. */
    change: new Intl.NumberFormat("en", { style: "currency", currency: "EUR", signDisplay: "exceptZero" }),
    percent: new Intl.NumberFormat("en", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    quantity: new Intl.NumberFormat("en", { maximumFractionDigits: 4 }),
  };
}

export type Formatters = ReturnType<typeof createFormatters>;

/** Created once. Case 3 measures why that matters. */
export const formatters = createFormatters();

/** Says how a quantity with a point or comma was read. Empty for whole numbers, which leave no doubt. */
export function explainQuantity(text: string): string {
  const quantity = parseQuantity(text);
  const separator = /[.,]/.exec(text)?.[0];
  if (quantity === undefined || !separator) return "";
  const reading = `Read as ${formatters.quantity.format(quantity)} ${quantity === 1 ? "share" : "shares"}.`;
  // "1,000" or "2.500" may be meant as thousands.
  const [whole, decimals] = text.trim().split(separator);
  return /^[1-9]\d{0,2}$/.test(whole!) && decimals!.length === 3 ? `${reading} For thousands, type ${whole}${decimals}.` : reading;
}

/** For example: "Buy 100 NCH1 at €101.50 or less". */
export function describeOrder({ side, quantity, stock, type, price }: Omit<Order, "id">): string {
  const action = `${side === "buy" ? "Buy" : "Sell"} ${formatters.quantity.format(quantity)} ${stock.symbol}`;
  if (price === undefined) return `${action} at the market price`;
  const limit = formatters.price.format(price);
  if (type === "limit") return `${action} at ${limit} or ${side === "buy" ? "less" : "more"}`;
  return `${action} when the price ${side === "buy" ? "rises" : "falls"} to ${limit}`;
}
