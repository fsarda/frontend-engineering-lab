import { useState } from "react";
import { StockCombobox } from "./StockCombobox.tsx";
import type { SearchStocks, Stock } from "./stocks.ts";
import { useStockSearch } from "./useStockSearch.ts";

interface Props {
  search: SearchStocks;
  selected: Stock | undefined;
  onSelect(stock: Stock): void;
  error: string | undefined;
}

/** Finds a stock. It keeps the text and the results to itself, so typing does not render the ticket. */
export function StockSearch({ search, selected, onSelect, error }: Props) {
  const [text, setText] = useState("");
  const results = useStockSearch(text.trim(), search);

  return (
    <StockCombobox
      text={text}
      onTextChange={setText}
      results={results}
      selected={selected}
      onSelect={onSelect}
      error={error}
    />
  );
}
