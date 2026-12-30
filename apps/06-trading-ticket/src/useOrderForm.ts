import { useState } from "react";
import type { Quote } from "./market.ts";
import { checkForm, type FormErrors, type Order, type OrderForm } from "./orders.ts";

const EMPTY: OrderForm = {
  stock: undefined,
  side: undefined,
  type: "market",
  quantity: "",
  price: "",
  confirmed: false,
};

export type OrderFormState = ReturnType<typeof useOrderForm>;

export function useOrderForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [failedChecks, setFailedChecks] = useState(0);

  return {
    form,
    errors,
    /** Grows each time that `check` finds something to correct. */
    failedChecks,
    change(changes: Partial<OrderForm>) {
      // A confirmation is for one exact order, so any other change withdraws it.
      setForm((current) => ({ ...current, confirmed: false, ...changes }));
      // An error goes away as soon as its field changes, and comes back only on sending.
      setErrors((current) => {
        const remaining = { ...current };
        for (const field of Object.keys(changes)) delete remaining[field as keyof FormErrors];
        delete remaining.confirmed;
        if (changes.type || changes.side) delete remaining.price;
        return remaining;
      });
    },
    /** Returns the order, or shows what is missing. */
    check(quote: Quote | undefined): Omit<Order, "id"> | undefined {
      const { errors, order } = checkForm(form, quote);
      setErrors(errors ?? {});
      if (errors) setFailedChecks((count) => count + 1);
      return order;
    },
    /** Keeps the stock and side, so that another order is quick but never an accidental copy. */
    clearQuantity() {
      setForm((current) => ({ ...current, quantity: "", confirmed: false }));
    },
  };
}
