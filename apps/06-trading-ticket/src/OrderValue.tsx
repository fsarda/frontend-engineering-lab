import type { Formatters } from "./format.ts";
import { priceFor, type Quote } from "./market.ts";
import { parsePrice, parseQuantity, type OrderForm } from "./orders.ts";

interface Props {
  form: OrderForm;
  quote: Quote | undefined;
  formatters: Formatters;
}

export function OrderValue({ form, quote, formatters }: Props) {
  const { side, type } = form;
  const quantity = parseQuantity(form.quantity);
  const price = type === "market" ? quote && side && priceFor(quote, side) : parsePrice(form.price);
  // A limit order cannot cost more, or bring in less. The others can.
  const bound = side === "buy" ? "At most" : "At least";

  return (
    <div className="field">
      <span id="value-label">Value</span>
      <p className="value" aria-labelledby="value-label">
        {quantity && price ? `${type === "limit" && side ? bound : "About"} ${formatters.price.format(quantity * price)}` : "–"}
      </p>
    </div>
  );
}
