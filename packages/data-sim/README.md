# data-sim

Simulated data for every case. It is seeded, so the naive and optimized versions get the same input.

```ts
import { createInstruments, priceFeed } from "@lab/data-sim";

const instruments = createInstruments(500);
priceFeed({ instruments, messagesPerSecond: 5_000 }).subscribe((tick) => {
  // { id, price, sentAt }
});
```

The feed runs in a Web Worker, so it behaves like a socket: each message arrives in its own task, and messages queue up while the main thread is busy. Generating the data does not take main-thread time.
