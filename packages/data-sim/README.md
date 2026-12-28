# data-sim

Simulated data for every case. It is seeded, so the naive and optimized versions get the same input.

```ts
import { createInstruments, priceFeed } from "@lab/data-sim";

const instruments = createInstruments(500);
priceFeed({ instruments, messagesPerSecond: 5_000 }).subscribe((tick) => {
  // { id, price, sentAt }
});
```

It runs on the main thread, so generating messages costs a little of the time being measured. That cost is the same in both versions of a case.
