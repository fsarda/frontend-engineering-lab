import type { Recorder } from "@lab/perf-kit";
import { searchPipeline, toObservable } from "@lab/streams";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Subject } from "rxjs";
import { describeOrder, formatters } from "./format.ts";
import type { Side } from "./market.ts";
import type { TicketProps } from "./NaiveTicket.tsx";
import type { Order, OrderForm } from "./orders.ts";
import { OrderValue } from "./OrderValue.tsx";
import { PriceBox } from "./PriceBox.tsx";
import { QuoteStore } from "./QuoteStore.ts";
import { sendOrders, type SendState } from "./sendOrders.ts";
import { NO_STOCKS, toErrorStocks } from "./stocks.ts";
import { TicketView } from "./TicketView.tsx";
import { useOrderForm } from "./useOrderForm.ts";

/** Prices render only where they are shown, and sending expects things to go wrong. */
export function Ticket({ market, service, search, recorder }: TicketProps) {
  const state = useOrderForm();
  const { stock, side } = state.form;
  const [store] = useState(() => new QuoteStore());
  const [queries] = useState(() => new Subject<string>());
  const [orders] = useState(() => new Subject<Order>());
  const [results, setResults] = useState(NO_STOCKS);
  const [sent, setSent] = useState<SendState>({ status: "idle" });

  useEffect(() => {
    const subscription = queries
      .pipe(searchPipeline({ search: toObservable(search), empty: NO_STOCKS, toErrorResults: toErrorStocks }))
      .subscribe(setResults);
    return () => subscription.unsubscribe();
  }, [queries, search]);

  const query = state.searchText.trim();
  useEffect(() => queries.next(query), [queries, query]);

  useEffect(() => (stock ? store.follow(market.quotes(stock)) : undefined), [store, market, stock]);

  useEffect(() => {
    const subscription = orders.pipe(sendOrders((order) => service.place(order))).subscribe((next) => {
      setSent(next);
      if (next.status === "placed") state.clearQuantity();
    });
    return () => subscription.unsubscribe();
    // `clearQuantity` only uses a state setter, so any render's copy works.
  }, [orders, service]);

  function send() {
    // An order without an answer comes first. A new one could be a second copy of it.
    if (sent.status === "unknown") {
      orders.next(sent.order);
      return;
    }
    const quote = store.get();
    const order = state.check(quote);
    if (!order || !quote) return;
    const expected = order.type === "market" ? { expectedPrice: order.side === "buy" ? quote.ask : quote.bid } : {};
    orders.next({ ...order, ...expected, id: crypto.randomUUID() });
  }

  return (
    <TicketView
      state={state}
      results={results}
      prices={<LivePriceBox store={store} side={side} recorder={recorder} />}
      value={<LiveOrderValue store={store} form={state.form} />}
      sending={sent.status === "sending"}
      submitLabel={sent.status === "unknown" ? "Check order" : "Send order"}
      outcome={<Outcome sent={sent} />}
      onSend={send}
    />
  );
}

function LivePriceBox({ store, ...props }: { store: QuoteStore; side: Side | undefined; recorder: Recorder }) {
  const quote = useSyncExternalStore(store.subscribe, store.get);
  return <PriceBox quote={quote} formatters={formatters} {...props} />;
}

function LiveOrderValue({ store, form }: { store: QuoteStore; form: OrderForm }) {
  const quote = useSyncExternalStore(store.subscribe, store.get);
  return <OrderValue form={form} quote={quote} formatters={formatters} />;
}

function describeOutcome(sent: SendState): string {
  switch (sent.status) {
    case "idle":
    case "sending":
      return "";
    case "placed": {
      const { status, fillPrice } = sent.order;
      return status === "filled"
        ? `Order filled at ${formatters.price.format(fillPrice!)}: ${describeOrder(sent.order)}.`
        : `Order placed and waiting: ${describeOrder(sent.order)}.`;
    }
    case "price-moved":
      return (
        `Not sent: the price moved from ${formatters.price.format(sent.order.expectedPrice!)} to ` +
        `${formatters.price.format(sent.price)}. Check the new price and press “Send order” again to accept it.`
      );
    case "unknown":
      return (
        `No answer, so the order may or may not be placed: ${describeOrder(sent.order)}. ` +
        "Press “Check order” to find out. It will not be placed twice."
      );
  }
}

/** One live region that is always there, so that screen readers announce each change. */
function Outcome({ sent }: { sent: SendState }) {
  return (
    <p role="status" data-status={sent.status}>
      {describeOutcome(sent)}
    </p>
  );
}
