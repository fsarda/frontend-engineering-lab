import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { Subject } from "rxjs";
import type { Order } from "./orders.ts";
import type { OrderService } from "./orderService.ts";
import { sendOrders, type SendState } from "./sendOrders.ts";

/**
 * Sends orders one at a time and says how the last one went. It does not
 * depend on the stock, so choosing another one never drops an order on its way.
 */
export function useOrderSubmission(service: OrderService, onPlaced: () => void) {
  const [orders] = useState(() => new Subject<Order>());
  const [sent, setSent] = useState<SendState>({ status: "idle" });
  // Always the latest callback, without subscribing again when it changes.
  const handlePlaced = useEffectEvent(onPlaced);

  useEffect(() => {
    const subscription = orders.pipe(sendOrders((order) => service.place(order))).subscribe((next) => {
      setSent(next);
      if (next.status === "placed") handlePlaced();
    });
    return () => subscription.unsubscribe();
  }, [orders, service]);

  const submit = useCallback((order: Order) => orders.next(order), [orders]);
  return { sent, submit };
}
