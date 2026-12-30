import { useId } from "react";
import { comparePrice, type PriceComparison } from "./comparePrice.ts";
import type { Formatters } from "./format.ts";
import type { Quote, Side } from "./market.ts";
import { parsePrice, parseQuantity, type OrderForm } from "./orders.ts";

interface Props {
  form: OrderForm;
  quote: Quote | undefined;
  formatters: Formatters;
  onConfirm(confirmed: boolean): void;
  error: string | undefined;
}

/** Has no figures, so that a screen reader announces it once and not with every price. */
function describeVerdict(verdict: PriceComparison["verdict"], side: Side, type: OrderForm["type"]): string {
  const worse = side === "sell" ? "below" : "above";
  switch (verdict) {
    case "better":
      return "";
    case "worse":
      return `Warning: you could ${side} ${worse} the market price, at a loss. The order would fill at once.`;
    case "expected-loss":
      return `A stop to ${side} is always ${worse} the market price. This is the loss you accept if it is reached.`;
    case "far":
      return `Warning: your ${type} price is far ${worse} the market price, and you could lose money. Is it a mistake?`;
    case "wrong-side":
      return `Warning: a stop to ${side} must be ${worse} the market price. This one would fill at once.`;
  }
}

/** Compares a limit or stop price with the market while the person types it. */
export function PriceCheck({ form, quote, formatters, onConfirm, error }: Props) {
  const id = useId();
  const { side, type } = form;
  if (type === "market") return null;

  const price = parsePrice(form.price);
  const quantity = parseQuantity(form.quantity);
  const comparison = side && quote && price ? comparePrice({ side, type, price }, quote) : undefined;
  const verdict = comparison?.verdict;
  // A stop on the wrong side would fill at the market price, so its own price gains nothing.
  const estimate = verdict === "wrong-side" ? undefined : comparison;

  return (
    <>
      <div className="field">
        <span id={`${id}-label`}>Profit or loss</span>
        <p className="value" data-loss={estimate !== undefined && estimate.difference < 0} aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`}>
          {estimate
            ? [
                // The broker looks for a better price, so a limit is the worst case.
                type === "limit" && estimate.difference < 0 && "Up to",
                quantity && formatters.change.format(estimate.difference * quantity),
                `(${formatters.percent.format(estimate.fraction)})`,
              ]
                .filter(Boolean)
                .join(" ")
            : "–"}
        </p>
      </div>
      <p className="hint" id={`${id}-hint`}>
        Estimate against trading now at the market price. It does not know what you paid for your shares.
      </p>
      <p className={verdict === "expected-loss" ? "hint" : "error"} role="status">
        {verdict && side ? describeVerdict(verdict, side, type) : ""}
      </p>
      {comparison && verdict === "far" && (
        <div>
          <label className="confirm">
            <input
              type="checkbox"
              checked={form.confirmed}
              aria-invalid={error !== undefined}
              aria-describedby={`${id}-error`}
              onChange={(event) => onConfirm(event.target.checked)}
            />
            Yes, {side} at {formatters.price.format(price!)}, {formatters.percent.format(-comparison.fraction)}{" "}
            {side === "sell" ? "below" : "above"} the market
          </label>
          <p className="error" id={`${id}-error`}>
            {error}
          </p>
        </div>
      )}
    </>
  );
}
