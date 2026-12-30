# 6. Trading ticket

An order ticket with live prices: find a stock, choose to buy or sell, choose the order type, and send it. It combines the techniques of the other cases, and adds what makes a ticket safe to use. The stocks, prices and broker are simulated.

## Problem

In a ticket, the price changes while people decide and the network can fail while they wait. A mistake costs money: an order placed twice, or at a price that nobody agreed to.

## Hypothesis

1. Rendering the whole ticket for every price makes typing slow.
2. Without extra care when sending, a double click or a lost answer places the order twice.

**The first one is wrong for a ticket this size.** The second one holds in every run.

## Versions

Both use the same [form](src/TicketView.tsx). Only how data reaches it, and how orders leave it, differ.

| | [Naive](src/NaiveTicket.tsx) | [Optimized](src/Ticket.tsx) | From |
| --- | --- | --- | --- |
| Prices | Every message | [Twice a second](src/QuoteStore.ts), always ending with the latest | [Case 1](../01-stream-bursts) |
| Rendering | The whole ticket | Only the price and the value | [Case 2](../02-large-grid) |
| Formatters | New in each render | Created once | [Case 3](../03-data-formatting) |
| Search | In the ticket, and shows the last answer to arrive | [Its own component](src/StockSearch.tsx), with `debounceTime` and `switchMap` | [Case 4](../04-async-races) |
| Double click | Sends two orders | [`exhaustMap`](src/sendOrders.ts) ignores the second | |
| Price moved | Fills at the new price | Rejects it over 0.15% worse, and asks again | |
| No answer | Waits forever | Gives up after 2.5 s, and checks the same order by its ID | |

The visits also reach the panel of [case 5](../05-ui-observability).

## Result

**Sending.** One person wants one order. Every one of the 5 runs gave the same result.

| What happens | Naive | Optimized |
| --- | ---: | ---: |
| Double click | **2 orders** | 1 order |
| No answer, so the person presses again | **2 orders** | 1 order |
| The price jumps 0.5% on the way | 1 order, at the worse price | 0 orders, until the person accepts the new price |

**Typing a quantity while prices arrive.** Median of 5 runs with 4x CPU throttling. The lowest and highest runs are in brackets.

| Version | Prices per second | FPS | Rendering, per second | A price stays on screen | Slowest key press |
| --- | ---: | ---: | ---: | ---: | ---: |
| Naive | 100 | 60 | 106 ms | 12 ms | 32 ms (32–48) |
| Optimized | 100 | 60 | 5 ms | 501 ms | 24 ms (24–24) |
| Naive | 1,000 | 60 | 173 ms | 6 ms | 24 ms (16–32) |
| Optimized | 1,000 | 60 | 5 ms | 501 ms | 24 ms (16–32) |

**The naive version is fast enough.** It spends about 20 to 35 times more on rendering, but a ticket is small, so there is time to spare. In a page with several tickets or a large grid, that work would add up.

**The reason to slow prices down is reading them.** A price that stays for 12 ms is a blur. In the optimized version, each one stays for at least half a second. It uses `throttleTime` and not `debounceTime`, which waits for a pause that a busy stock never has.

**How it was measured.** Production build in headless Chromium 159, on a shared cloud machine (Intel Xeon at 2.30 GHz, no GPU). [Raw reports](../../docs/results/06-trading-ticket.json). To repeat it (about 3 minutes):

```sh
pnpm build
pnpm bench --only trading-ticket --ms 1000
```

## Usability

- **Keyboard:** the whole order can be placed without a mouse. The search follows the ARIA combobox pattern, and Enter in the list chooses a stock without sending the order.
- **No default side.** Choosing buy or sell is always a decision.
- **Errors appear on sending**, next to each field, and the focus goes to the first one. The button is never disabled without a reason.
- **A limit or stop price is compared with the market while you type**, with the estimated profit or loss. The ticket does not know what you paid, so the estimate is against trading now at the market price. For a limit it is the worst case, because the order can fill at a better price.
- **A price far from the market has to be confirmed.** For a limit, that is more than 2% worse than the market. Any limit worse than the market gets a warning. A confirmation is for one exact order: changing anything withdraws it.
- **Stops follow another rule.** A stop to sell is below the market on purpose, so a loss is normal and gets an explanation instead of a warning. It needs confirmation beyond 10%. A stop on the other side of the market would fill at once, so it is not allowed.
- **Quantities can have up to four decimals**, with a point or a comma. "1,000" is a thousand in English and one in Spanish: the ticket reads it as one, says so while you type, and says how to write a thousand.
- **Screen readers are told about results, not prices.** A live region with prices would never stop talking.
- **Nothing depends on color alone.** The side in use also has bold text and an underline.
- **The quantity is cleared after each order**, so that pressing again does not repeat it.

## Trade-offs

- **The price on screen can be half a second old.** That is why a market order carries the price that the person saw, and the broker compares it.
- **A tolerance is a business decision.** With 0, most orders in a fast market would be rejected. With too much, it protects nobody.
- **So are the 2% and 10% of the price check.** Volatile stocks need more room. The check runs only in the ticket, so a real broker has to repeat it.
- **Safe retries need the server's help.** The ticket creates the ID, but the broker has to recognize it.
- **`disabled` would also stop a double click**, but it would leave the naive ticket stuck when there is no answer.
- **The simulated broker is simple.** It has no partial fills, trading hours or balance checks, and orders are lost when the page closes.
- **It has not been tested with a screen reader.** The checks were Lighthouse and the keyboard.
