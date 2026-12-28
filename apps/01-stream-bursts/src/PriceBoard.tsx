import type { Prices } from "./usePrices.ts";

/** The same component for both versions: only the way updates reach it differs. */
export function PriceBoard({ prices }: { prices: Prices }) {
  return (
    <ul className="board">
      {[...prices].map(([id, price]) => (
        <li key={id}>
          <span>{id}</span>
          <strong>{price.toFixed(2)}</strong>
        </li>
      ))}
    </ul>
  );
}
