import type { Recorder } from "@lab/perf-kit";
import { useEffect, useRef } from "react";
import type { Formatters } from "./format.ts";
import { priceFor, type Quote, type Side } from "./market.ts";

interface Props {
  quote: Quote | undefined;
  side: Side | undefined;
  formatters: Formatters;
  recorder: Recorder;
}

const SIDES = [
  ["buy", "Buy at"],
  ["sell", "Sell at"],
] as const;

/** Both prices, with the one that applies to the order highlighted. */
export function PriceBox({ quote, side, formatters, recorder }: Props) {
  const lastChange = useRef<number>(undefined);

  // How long each price stays on screen. Too short, and nobody can read it.
  useEffect(() => {
    if (!quote) return;
    const now = performance.now();
    if (lastChange.current !== undefined) recorder.record("price-on-screen", now - lastChange.current);
    lastChange.current = now;
  }, [quote?.bid, quote?.ask, recorder]);

  return (
    // Not a live region: a screen reader would never stop reading prices.
    <dl className="prices">
      {SIDES.map(([value, label]) => (
        <div key={value} data-active={side === value}>
          <dt>{label}</dt>
          <dd>{quote ? formatters.price.format(priceFor(quote, value)) : "–"}</dd>
        </div>
      ))}
    </dl>
  );
}
