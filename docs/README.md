# Results

Published results, screenshots and articles go here.

- [`results/01-stream-bursts.json`](results/01-stream-bursts.json): raw reports behind the table in [case 1](../apps/01-stream-bursts)
- [`results/02-large-grid.json`](results/02-large-grid.json): the same for [case 2](../apps/02-large-grid)
- [`results/03-data-formatting.json`](results/03-data-formatting.json): the same for [case 3](../apps/03-data-formatting)
- [`results/04-async-races.json`](results/04-async-races.json): the same for [case 4](../apps/04-async-races)
- [`results/05-ui-observability.json`](results/05-ui-observability.json): the same for [case 5](../apps/05-ui-observability)
- [`results/06-trading-ticket.json`](results/06-trading-ticket.json): the same for [case 6](../apps/06-trading-ticket)

`pnpm bench` writes raw output to `benchmarks/results/`, which is not committed. When a case is finished, its raw reports are copied to `results/`, with the machine and settings used.
