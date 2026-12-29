import { formatAsText, type BulkRequest } from "./bulk.ts";

self.addEventListener("message", ({ data }: MessageEvent<BulkRequest>) => {
  self.postMessage(formatAsText(data));
});
