import { priceFeed, type PriceTick } from "@lab/data-sim";
import type { Recorder } from "@lab/perf-kit";
import { conflateByKey } from "@lab/streams";
import { memo, useEffect, useState, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { createFormatters, formatQuote, getFormatters, type FormattedQuote, type Quote } from "./formatters.ts";

export type Formatting = "new" | "cached" | "pipeline";

interface Props {
  quotes: readonly Quote[];
  messagesPerSecond: number;
  running: boolean;
  locale: string;
  formatting: Formatting;
  recorder: Recorder;
}

export function LiveTable({ formatting, ...props }: Props) {
  switch (formatting) {
    case "new":
      return <Table {...props} toRow={keepRaw} RowComponent={NewFormattersRow} />;
    case "cached":
      return <Table {...props} toRow={keepRaw} RowComponent={CachedFormattersRow} />;
    case "pipeline":
      return <Table {...props} toRow={formatWithCache} RowComponent={FormattedRow} />;
  }
}

const keepRaw = (quote: Quote) => quote;
const formatWithCache = (quote: Quote, locale: string) => formatQuote(quote, getFormatters(locale));

interface RowProps<T> {
  row: T;
  locale: string;
}

const FormattedRow = memo(function FormattedRow({ row }: RowProps<FormattedQuote>) {
  return (
    <tr>
      <th scope="row">{row.id}</th>
      <td>{row.price}</td>
      <td>{row.change}</td>
      <td>{row.value}</td>
      <td>{row.updatedAt}</td>
    </tr>
  );
});

/** Creates four formatters per render, as inline `new Intl.NumberFormat()` calls in the cells would. */
const NewFormattersRow = memo(function NewFormattersRow({ row, locale }: RowProps<Quote>) {
  return <FormattedRow row={formatQuote(row, createFormatters(locale))} locale={locale} />;
});

const CachedFormattersRow = memo(function CachedFormattersRow({ row, locale }: RowProps<Quote>) {
  return <FormattedRow row={formatQuote(row, getFormatters(locale))} locale={locale} />;
});

interface TableProps<T> extends Omit<Props, "formatting"> {
  /** Prepares a quote for state. Runs in the stream, before React. */
  toRow(quote: Quote, locale: string): T;
  RowComponent: ComponentType<RowProps<T>>;
}

/** Rows are memoized in every version, so only rows with a new price are formatted. */
function Table<T extends { id: string }>({
  quotes,
  messagesPerSecond,
  running,
  locale,
  recorder,
  toRow,
  RowComponent,
}: TableProps<T>) {
  const [rows, setRows] = useState(() => new Map(quotes.map((quote) => [quote.id, toRow(quote, locale)])));

  useEffect(() => {
    if (!running) return;
    const quotesById = new Map(quotes.map((quote) => [quote.id, quote]));

    function update(ticks: ReadonlyMap<string, PriceTick>) {
      const start = performance.now();
      const changes = [...ticks.values()].map(({ id, price, sentAt }) =>
        toRow({ ...quotesById.get(id)!, price, updatedAt: performance.timeOrigin + sentAt }, locale),
      );
      // Render in the frame the data arrives in; see case 1.
      flushSync(() =>
        setRows((current) => {
          const next = new Map(current);
          for (const row of changes) next.set(row.id, row);
          return next;
        }),
      );
      // Covers formatting wherever it happens: in the stream or while rendering.
      recorder.measureSince("update", start);
      recorder.record("rows-per-update", changes.length);
    }

    const subscription = priceFeed({ instruments: quotes, messagesPerSecond })
      .pipe(conflateByKey((tick) => tick.id))
      .subscribe(update);
    return () => subscription.unsubscribe();
  }, [quotes, messagesPerSecond, running, locale, recorder, toRow]);

  return (
    <div className="scroll">
      <table className="quotes">
        <thead>
          <tr>
            <th scope="col">Symbol</th>
            <th scope="col">Price</th>
            <th scope="col">Change</th>
            <th scope="col">Value</th>
            <th scope="col">Updated</th>
          </tr>
        </thead>
        <tbody>
          {[...rows].map(([id, row]) => (
            <RowComponent key={id} row={row} locale={locale} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
