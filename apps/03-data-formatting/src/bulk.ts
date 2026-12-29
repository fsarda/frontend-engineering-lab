import { formatQuote, getFormatters, type Quote } from "./formatters.ts";

export interface BulkRequest {
  quotes: readonly Quote[];
  locale: string;
}

/** Formats every quote as tab-separated text, ready to paste into a spreadsheet. */
export function formatAsText({ quotes, locale }: BulkRequest): string {
  const formatters = getFormatters(locale);
  return quotes
    .map((quote) => {
      const { id, price, change, value, updatedAt } = formatQuote(quote, formatters);
      return [id, price, change, value, updatedAt].join("\t");
    })
    .join("\n");
}

/** Does the same in a Web Worker. */
export function formatInWorker(request: BulkRequest): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const worker = new Worker(new URL("./bulk.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<string>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || "The formatting worker failed"));
    };
    worker.postMessage(request);
  });
}
