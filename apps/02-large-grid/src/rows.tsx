import type { Instrument } from "@lab/data-sim";
import { memo, useCallback, useSyncExternalStore } from "react";
import type { PriceStore } from "./PriceStore.ts";

/** Rows rendered since the last commit. Written during render only because this app measures renders. */
export const rowRenders = { count: 0 };

interface RowProps {
  instrument: Instrument;
  price: number;
  /** Position in the full table, from 1. The header is row 1. */
  rowIndex: number;
}

export function Row({ instrument, price, rowIndex }: RowProps) {
  rowRenders.count += 1;
  const change = (price / instrument.price - 1) * 100;
  return (
    <tr aria-rowindex={rowIndex}>
      <th scope="row">{instrument.id}</th>
      <td>{instrument.price.toFixed(2)}</td>
      <td>{price.toFixed(2)}</td>
      <td>{`${change > 0 ? "+" : ""}${change.toFixed(2)}%`}</td>
    </tr>
  );
}

export const MemoRow = memo(Row);

interface SubscribedRowProps extends Omit<RowProps, "price"> {
  store: PriceStore;
}

/** Reads its own price, so a price change renders this row and nothing above it. */
export const SubscribedRow = memo(function SubscribedRow({ store, instrument, rowIndex }: SubscribedRowProps) {
  const { id } = instrument;
  const subscribe = useCallback((listener: () => void) => store.subscribe(id, listener), [store, id]);
  const price = useSyncExternalStore(subscribe, () => store.get(id));
  return <Row instrument={instrument} price={price} rowIndex={rowIndex} />;
});
