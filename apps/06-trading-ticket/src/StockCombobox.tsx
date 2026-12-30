import { useId, useState, type KeyboardEvent } from "react";
import type { Stock, StockResults } from "./stocks.ts";

interface Props {
  text: string;
  onTextChange(text: string): void;
  results: StockResults;
  selected: Stock | undefined;
  onSelect(stock: Stock): void;
  error: string | undefined;
}

/** Text box with a list of options, after the ARIA combobox pattern. Focus stays in the box. */
export function StockCombobox({ text, onTextChange, results, selected, onSelect, error }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const query = text.trim();
  // Results for another query would put the wrong stock under the cursor.
  const stocks = query !== "" && results.query === query ? results.stocks : [];
  const waiting = query !== "" && results.query !== query;
  const expanded = open && stocks.length > 0;
  const optionId = (index: number) => `${id}-option-${index}`;

  function select(stock: Stock) {
    onSelect(stock);
    onTextChange(stock.name);
    setOpen(false);
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!expanded) setOpen(true);
      else setActive((active + (event.key === "ArrowDown" ? 1 : -1) + stocks.length) % stocks.length);
    } else if (event.key === "Enter" && open) {
      // Enter chooses a stock here. It must not send the order.
      event.preventDefault();
      if (expanded) select(stocks[active]!);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  let status = "";
  if (open && query !== "") {
    if (waiting) status = "Searching…";
    else if (results.error) status = "The search failed. Change the text to try again.";
    else status = stocks.length === 0 ? "No stocks found." : `${stocks.length} stocks. Use the arrow keys to choose.`;
  }

  return (
    <div className="field">
      <label htmlFor={id}>Stock</label>
      <div className="combobox">
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          placeholder="Name or symbol"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={`${id}-list`}
          aria-activedescendant={expanded ? optionId(active) : undefined}
          aria-invalid={error !== undefined}
          aria-describedby={`${id}-error`}
          data-field="stock"
          value={text}
          onChange={(event) => {
            onTextChange(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={handleKey}
          onBlur={() => {
            setOpen(false);
            // Never leave a text that does not match the selected stock.
            if (selected) onTextChange(selected.name);
          }}
        />
        <ul id={`${id}-list`} role="listbox" aria-label="Stocks" hidden={!expanded}>
          {stocks.map((stock, index) => (
            <li
              key={stock.symbol}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              // Keeps the focus in the box, so that `onBlur` does not close the list first.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => select(stock)}
            >
              <strong>{stock.symbol}</strong> {stock.name}
            </li>
          ))}
        </ul>
        <p className={expanded ? "visually-hidden" : "popup"} role="status">
          {status}
        </p>
      </div>
      <p className="error" id={`${id}-error`}>
        {error}
      </p>
    </div>
  );
}
