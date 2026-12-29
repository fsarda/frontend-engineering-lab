import { useSyncExternalStore } from "react";
import { describeOrder, formatters } from "./format.ts";
import type { OrderService, PlacedOrder } from "./orderService.ts";

function describeStatus({ status, fillPrice }: PlacedOrder): string {
  if (status === "filled") return `Filled at ${formatters.price.format(fillPrice!)}`;
  return status === "waiting" ? "Waiting" : "Cancelled";
}

/** What the broker really has, which can differ from what the ticket was told. */
export function OrderList({ service }: { service: OrderService }) {
  const orders = useSyncExternalStore(service.subscribe, service.orders);

  return (
    <section aria-labelledby="orders">
      <h2 id="orders">Orders at the broker</h2>
      {orders.length === 0 ? (
        <p>None yet.</p>
      ) : (
        <ul className="orders" aria-live="polite">
          {orders.map((order) => (
            <li key={order.id}>
              <span>{describeOrder(order)}</span>
              <strong>{describeStatus(order)}</strong>
              {order.status === "waiting" && (
                <button type="button" onClick={() => service.cancel(order.id)}>
                  Cancel<span className="visually-hidden">: {describeOrder(order)}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
