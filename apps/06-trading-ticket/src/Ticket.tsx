import type { Recorder } from "@lab/perf-kit";
import { useSyncExternalStore } from "react";
import { describeOrder, formatters } from "./format.ts";
import type { Side } from "./market.ts";
import type { TicketProps } from "./NaiveTicket.tsx";
import { OrderValue } from "./OrderValue.tsx";
import { PriceBox } from "./PriceBox.tsx";
import { PriceCheck } from "./PriceCheck.tsx";
import type { QuoteStore } from "./QuoteStore.ts";
import type { SendState } from "./sendOrders.ts";
import { StockSearch } from "./StockSearch.tsx";
import { TicketView } from "./TicketView.tsx";
import { useOrderForm, type OrderFormState } from "./useOrderForm.ts";
import { useOrderSubmission } from "./useOrderSubmission.ts";
import { useQuotes } from "./useQuotes.ts";

/** Prices render only where they are shown, and sending expects things to go wrong. */
export function Ticket({ market, service, search, recorder }: TicketProps) {
  const state = useOrderForm();
  const { stock, side } = state.form;
  const store = useQuotes(market, stock);
  const { sent, submit } = useOrderSubmission(service, state.clearQuantity);

  function send() {
    // An order without an answer comes first. A new one could be a second copy of it.
    if (sent.status === "unknown") {
      submit(sent.order);
      return;
    }
    const quote = store.get();
    const order = state.check(quote);
    if (!order || !quote) return;
    const expected = order.type === "market" ? { expectedPrice: order.side === "buy" ? quote.ask : quote.bid } : {};
    submit({ ...order, ...expected, id: crypto.randomUUID() });
  }

  return (
    <TicketView
      state={state}
      stockSearch={
        <StockSearch
          search={search}
          selected={stock}
          onSelect={(stock) => state.change({ stock })}
          error={state.errors.stock}
        />
      }
      prices={<LivePriceBox store={store} side={side} recorder={recorder} />}
      value={<LiveOrderValue store={store} state={state} />}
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

function LiveOrderValue({ store, state }: { store: QuoteStore; state: OrderFormState }) {
  const quote = useSyncExternalStore(store.subscribe, store.get);
  const { form, errors, change } = state;
  return (
    <>
      <OrderValue form={form} quote={quote} formatters={formatters} />
      <PriceCheck
        form={form}
        quote={quote}
        formatters={formatters}
        onConfirm={(confirmed) => change({ confirmed })}
        error={errors.confirmed}
      />
    </>
  );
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
