import { catchError, concat, defer, exhaustMap, map, of, timeout, type OperatorFunction } from "rxjs";
import type { Order } from "./orders.ts";
import { PriceMovedError, type PlacedOrder } from "./orderService.ts";

export const ANSWER_TIMEOUT_MS = 2_500;

export type SendState =
  | { status: "idle" }
  | { status: "sending"; order: Order }
  | { status: "placed"; order: PlacedOrder }
  | { status: "price-moved"; order: Order; price: number }
  /** Nobody knows if the order was placed, so the only safe step is to send the same one again. */
  | { status: "unknown"; order: Order };

/**
 * Sends one order at a time. `exhaustMap` ignores orders that arrive while
 * another is on its way, such as the second click of a double click.
 */
export function sendOrders(place: (order: Order) => Promise<PlacedOrder>): OperatorFunction<Order, SendState> {
  return exhaustMap((order) =>
    concat(
      of<SendState>({ status: "sending", order }),
      defer(() => place(order)).pipe(
        timeout(ANSWER_TIMEOUT_MS),
        map((placed): SendState => ({ status: "placed", order: placed })),
        catchError((error: unknown) => {
          const next: SendState =
            error instanceof PriceMovedError
              ? { status: "price-moved", order, price: error.price }
              : // A timeout or a lost connection: it may have failed before or after placing the order.
                { status: "unknown", order };
          return of(next);
        }),
      ),
    ),
  );
}
