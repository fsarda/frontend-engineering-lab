import { searchPipeline, toObservable } from "@lab/streams";
import { useEffect, useState } from "react";
import { Subject } from "rxjs";
import { NO_STOCKS, toErrorStocks, type SearchStocks, type StockResults } from "./stocks.ts";

/** The stocks for a query. Waits for a pause in typing, and cancels the previous search. */
export function useStockSearch(query: string, search: SearchStocks): StockResults {
  const [queries] = useState(() => new Subject<string>());
  const [results, setResults] = useState(NO_STOCKS);

  useEffect(() => {
    const subscription = queries
      .pipe(searchPipeline({ search: toObservable(search), empty: NO_STOCKS, toErrorResults: toErrorStocks }))
      .subscribe(setResults);
    return () => subscription.unsubscribe();
  }, [queries, search]);

  // After the effect above, so that the first query has a subscriber.
  useEffect(() => queries.next(query), [queries, query]);

  return results;
}
