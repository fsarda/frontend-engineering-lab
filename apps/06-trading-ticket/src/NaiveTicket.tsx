import type { Recorder } from "@lab/perf-kit";
import { useEffect, useState } from "react";
import { createFormatters, describeOrder } from "./format.ts";
import type { Market, Quote } from "./market.ts";
import type { OrderService } from "./orderService.ts";
import { OrderValue } from "./OrderValue.tsx";
import { PriceBox } from "./PriceBox.tsx";
import { PriceCheck } from "./PriceCheck.tsx";
import { StockCombobox } from "./StockCombobox.tsx";
import { NO_STOCKS, toErrorStocks, type SearchStocks } from "./stocks.ts";
import { TicketView } from "./TicketView.tsx";
import { useOrderForm } from "./useOrderForm.ts";

export interface TicketProps {
  market: Market;
  service: OrderService;
  search: SearchStocks;
  recorder: Recorder;
}

/** Works when nothing goes wrong. Every price renders the whole ticket, and sending trusts the network. */
export function NaiveTicket({ market, service, search, recorder }: TicketProps) {
  const state = useOrderForm();
  const { stock } = state.form;
  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState(NO_STOCKS);
  const [quote, setQuote] = useState<Quote>();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const formatters = createFormatters();

  const query = searchText.trim();
  useEffect(() => {
    if (query !== "") search(query).then(setResults, (error: unknown) => setResults(toErrorStocks(query, error)));
  }, [query, search]);

  useEffect(() => {
    if (!stock) return;
    setQuote(undefined);
    const subscription = market.quotes(stock).subscribe(setQuote);
    return () => subscription.unsubscribe();
  }, [market, stock]);

  async function send() {
    const order = state.check(quote);
    if (!order) return;
    setSending(true);
    setMessage("");
    const placed = await service.place({ ...order, id: crypto.randomUUID() });
    setSending(false);
    setMessage(`${describeOrder(placed)}: ${placed.status}`);
  }

  return (
    <TicketView
      state={state}
      stockSearch={
        <StockCombobox
          text={searchText}
          onTextChange={setSearchText}
          // The common mistake: taking the last results to arrive for those of the current text.
          results={{ ...results, query }}
          selected={stock}
          onSelect={(stock) => state.change({ stock })}
          error={state.errors.stock}
        />
      }
      prices={<PriceBox quote={quote} side={state.form.side} formatters={formatters} recorder={recorder} />}
      value={
        <>
          <OrderValue form={state.form} quote={quote} formatters={formatters} />
          <PriceCheck
            form={state.form}
            quote={quote}
            formatters={formatters}
            onConfirm={(confirmed) => state.change({ confirmed })}
            error={state.errors.confirmed}
          />
        </>
      }
      sending={sending}
      outcome={<p role="status">{message}</p>}
      onSend={send}
    />
  );
}
