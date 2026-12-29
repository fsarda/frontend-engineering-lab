import { priceFeed, type Instrument } from "@lab/data-sim";
import { conflateByKey } from "@lab/streams";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { GridTable, type RowsInDom } from "./GridTable.tsx";
import { PriceStore } from "./PriceStore.ts";
import { MemoRow, Row, SubscribedRow } from "./rows.tsx";

export type Updates = "root" | "memo" | "subscriptions";

interface Props {
  instruments: readonly Instrument[];
  messagesPerSecond: number;
  running: boolean;
  rowsInDom: RowsInDom;
  updates: Updates;
}

export function LiveGrid({ updates, ...props }: Props) {
  return updates === "subscriptions" ? (
    <SubscriptionGrid {...props} />
  ) : (
    <RootStateGrid {...props} RowComponent={updates === "memo" ? MemoRow : Row} />
  );
}

type FeedOptions = Pick<Props, "instruments" | "messagesPerSecond" | "running">;

/**
 * Calls `onChanges` once per frame with the prices that changed. Every version
 * gets its data this way, so they differ only in how they render it.
 */
function useFeed({ instruments, messagesPerSecond, running }: FeedOptions, onChanges: (changes: Instrument[]) => void) {
  useEffect(() => {
    if (!running) return;
    const subscription = priceFeed({ instruments, messagesPerSecond })
      .pipe(conflateByKey((tick) => tick.id))
      .subscribe((ticks) => onChanges([...ticks.values()]));
    return () => subscription.unsubscribe();
  }, [instruments, messagesPerSecond, running, onChanges]);
}

type GridProps = Omit<Props, "updates">;

/** All prices live in one state value, so every change renders the grid from the top. */
function RootStateGrid({ rowsInDom, RowComponent, ...feed }: GridProps & { RowComponent: typeof Row | typeof MemoRow }) {
  const { instruments } = feed;
  const [prices, setPrices] = useState(() => new Map(instruments.map(({ id, price }) => [id, price])));
  const [onChanges] = useState(() => (changes: Instrument[]) => {
    // Render in the frame the data arrives in; see case 1.
    flushSync(() =>
      setPrices((current) => {
        const next = new Map(current);
        for (const { id, price } of changes) next.set(id, price);
        return next;
      }),
    );
  });
  useFeed(feed, onChanges);

  return (
    <GridTable
      instruments={instruments}
      rowsInDom={rowsInDom}
      renderRow={(instrument, rowIndex) => (
        <RowComponent
          key={instrument.id}
          instrument={instrument}
          price={prices.get(instrument.id)!}
          rowIndex={rowIndex}
        />
      )}
    />
  );
}

/** Prices live in a store, and each row subscribes to its own. The grid itself does not render on updates. */
function SubscriptionGrid({ rowsInDom, ...feed }: GridProps) {
  const { instruments } = feed;
  const [store] = useState(() => new PriceStore(instruments));
  const [onChanges] = useState(() => (changes: Instrument[]) => store.update(changes));
  useFeed(feed, onChanges);

  return (
    <GridTable
      instruments={instruments}
      rowsInDom={rowsInDom}
      renderRow={(instrument, rowIndex) => (
        <SubscribedRow key={instrument.id} store={store} instrument={instrument} rowIndex={rowIndex} />
      )}
    />
  );
}
