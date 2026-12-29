import { useEffect, useId, useRef, type ReactNode } from "react";
import type { OrderType } from "./orders.ts";
import type { Side } from "./market.ts";
import type { StockResults } from "./stocks.ts";
import { StockSearch } from "./StockSearch.tsx";
import type { OrderFormState } from "./useOrderForm.ts";

const SIDES: { value: Side; label: string }[] = [
  { value: "buy", label: "Buy" },
  { value: "sell", label: "Sell" },
];
const TYPES: { value: OrderType; label: string; hint: string }[] = [
  { value: "market", label: "Market", hint: "Fills now, at the best available price." },
  { value: "limit", label: "Limit", hint: "Fills only at your price or a better one." },
  { value: "stop", label: "Stop", hint: "Waits until the price reaches yours, then fills at the market price." },
];

interface Props {
  state: OrderFormState;
  results: StockResults;
  prices: ReactNode;
  value: ReactNode;
  sending: boolean;
  submitLabel?: string;
  /** What happened to the last order. */
  outcome: ReactNode;
  onSend(): void;
}

/** The ticket as people see it. Both versions use it: only how data reaches it differs. */
export function TicketView({ state, results, prices, value, sending, submitLabel = "Send order", outcome, onSend }: Props) {
  const { form, errors, failedChecks, change } = state;
  const id = useId();
  const element = useRef<HTMLFormElement>(null);

  // After a failed check, go to the first field to correct.
  useEffect(() => {
    if (failedChecks > 0) element.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [failedChecks]);

  return (
    <form
      ref={element}
      className="ticket"
      aria-label="Order ticket"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <StockSearch
        text={state.searchText}
        onTextChange={state.setSearchText}
        results={results}
        selected={form.stock}
        onSelect={(stock) => {
          change({ stock });
          state.setSearchText(stock.name);
        }}
        error={errors.stock}
      />

      <p className="selected">
        {form.stock ? (
          <>
            <strong>{form.stock.symbol}</strong> {form.stock.name}
          </>
        ) : (
          "No stock selected"
        )}
      </p>

      <fieldset className="segments" aria-describedby={`${id}-side`}>
        <legend>Side</legend>
        {SIDES.map(({ value, label }) => (
          <label key={value}>
            <input
              type="radio"
              name={`${id}-side`}
              checked={form.side === value}
              aria-invalid={errors.side !== undefined}
              onChange={() => change({ side: value })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <p className="error" id={`${id}-side`}>
        {errors.side}
      </p>

      {prices}

      <fieldset className="segments">
        <legend>Order type</legend>
        {TYPES.map(({ value, label }) => (
          <label key={value}>
            <input
              type="radio"
              name={`${id}-type`}
              checked={form.type === value}
              aria-describedby={`${id}-hint`}
              onChange={() => change({ type: value })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <p className="hint" id={`${id}-hint`}>
        {TYPES.find(({ value }) => value === form.type)!.hint}
      </p>

      <NumberField
        label="Quantity"
        inputMode="numeric"
        value={form.quantity}
        error={errors.quantity}
        onChange={(quantity) => change({ quantity })}
      />
      {form.type !== "market" && (
        <NumberField
          label={form.type === "limit" ? "Limit price (€)" : "Stop price (€)"}
          inputMode="decimal"
          value={form.price}
          error={errors.price}
          onChange={(price) => change({ price })}
        />
      )}

      {value}

      {/* Not `disabled`: that would lose the focus, and hide why nothing happens. */}
      <button type="submit" aria-disabled={sending}>
        {sending ? "Sending…" : submitLabel}
      </button>
      <div className="outcome">{outcome}</div>
    </form>
  );
}

interface NumberFieldProps {
  label: string;
  inputMode: "numeric" | "decimal";
  value: string;
  error: string | undefined;
  onChange(value: string): void;
}

/** A text box, because `type="number"` changes its value when the mouse wheel moves over it. */
function NumberField({ label, inputMode, value, error, onChange }: NumberFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        value={value}
        aria-invalid={error !== undefined}
        aria-describedby={`${id}-error`}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="error" id={`${id}-error`}>
        {error}
      </p>
    </div>
  );
}
