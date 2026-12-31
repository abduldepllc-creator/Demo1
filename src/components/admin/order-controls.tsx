"use client";

import { Banknote, Printer, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteOrder, setOrderStatus, setPayment, updateOrder } from "@/actions/admin";
import { ADMIN_PATH, orderStatuses } from "@/config/admin";
import { provinces } from "@/config/site";
import type { OrderStatus, PaymentStatus } from "@/types";
import type { AdminOrder } from "@/types/admin";
import { confirm, confirmDelete } from "./confirm";
import { Fields, type Field, type Values } from "./fields";
import { useAction } from "./use-action";

const next: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: "confirmed", label: "Confirm order" },
  confirmed: { status: "shipped", label: "Mark as on its way" },
  shipped: { status: "delivered", label: "Mark as delivered" },
};

const label = (status: OrderStatus) => orderStatuses.find((s) => s.value === status)!.label;

function useStatus(id: string, number: string) {
  const { pending, run } = useAction();
  async function change(status: OrderStatus) {
    if (
      status === "cancelled" &&
      !(await confirm({
        title: `Cancel order ${number}?`,
        text: "The pieces go back into stock. The customer sees the order as cancelled.",
        action: "Cancel order",
      }))
    ) {
      return;
    }
    run(
      () => setOrderStatus(id, status),
      `${number}: ${label(status)}`,
      () => window.dispatchEvent(new Event("admin-changed")),
    );
  }
  return { pending, change };
}

export function StatusSelect({ id, number, status }: { id: string; number: string; status: OrderStatus }) {
  const { pending, change } = useStatus(id, number);
  return (
    <select
      aria-label={`Status of ${number}`}
      value={status}
      disabled={pending}
      onChange={(event) => void change(event.target.value as OrderStatus)}
      className={`field w-auto border-transparent py-1.5 font-semibold ${orderStatuses.find((s) => s.value === status)!.badge}`}
    >
      {orderStatuses.map((s) => (
        <option key={s.value} value={s.value} className="bg-white text-ink">
          {s.label}
        </option>
      ))}
    </select>
  );
}

export function OrderActions({
  id,
  number,
  status,
  payment,
}: {
  id: string;
  number: string;
  status: OrderStatus;
  payment: PaymentStatus;
}) {
  const { pending, change } = useStatus(id, number);
  const { pending: deleting, run } = useAction();
  const router = useRouter();
  const step = next[status];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {step && (
        <button
          type="button"
          disabled={pending}
          onClick={() => void change(step.status)}
          className="btn btn-primary"
        >
          {step.label}
        </button>
      )}
      <StatusSelect id={id} number={number} status={status} />
      <button
        type="button"
        disabled={deleting}
        onClick={() =>
          run(
            () => setPayment(id, payment === "paid" ? "unpaid" : "paid"),
            payment === "paid" ? `${number} is not paid` : `${number} is paid`,
          )
        }
        className="btn btn-outline"
      >
        <Banknote aria-hidden className="size-4" />
        {payment === "paid" ? "Mark as not paid" : "Mark as paid"}
      </button>
      <button type="button" onClick={() => window.print()} className="btn btn-outline">
        <Printer aria-hidden className="size-4" />
        Print
      </button>
      {status === "cancelled" && (
        <button
          type="button"
          disabled={deleting}
          onClick={async () => {
            if (await confirmDelete(`order ${number}`)) {
              run(
                () => deleteOrder(id),
                `Order ${number} deleted`,
                () => router.push(`${ADMIN_PATH}/orders`),
              );
            }
          }}
          className="btn btn-outline text-danger"
        >
          <Trash2 aria-hidden className="size-4" />
          Delete
        </button>
      )}
    </div>
  );
}

const fields: Field[] = [
  { name: "customer_name", label: "Name" },
  { name: "phone", label: "Mobile number" },
  { name: "address", label: "Address" },
  { name: "city", label: "City", half: true },
  {
    name: "province",
    label: "Province",
    type: "select",
    half: true,
    options: provinces.map((value) => ({ value, label: value })),
  },
  { name: "courier", label: "Courier", half: true, optional: true, hint: "Like TCS, Leopards or M&P" },
  { name: "tracking_number", label: "Tracking number", half: true, optional: true },
  {
    name: "tracking_url",
    label: "Tracking link",
    optional: true,
    hint: "The customer sees courier, number and link on the order page at once.",
  },
  {
    name: "delivery_cost",
    label: "Courier charged you",
    type: "number",
    prefix: "Rs.",
    optional: true,
    hint: "For your profit report. Empty counts as the same as the delivery fee. Customers never see this.",
  },
  {
    name: "admin_note",
    label: "Private note",
    type: "textarea",
    optional: true,
    hint: "Customers never see this.",
  },
];

export function OrderEditForm({ order }: { order: AdminOrder }) {
  const { id, customer_name, phone, address, city, province, admin_note } = order;
  const [values, setValues] = useState<Values>({
    customer_name,
    phone,
    address,
    city,
    province,
    admin_note: admin_note ?? "",
    courier: order.courier ?? "",
    tracking_number: order.tracking_number ?? "",
    tracking_url: order.tracking_url ?? "",
    delivery_cost: order.delivery_cost,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          try {
            const result = await updateOrder(id, values);
            setErrors(result.ok ? {} : (result.fields ?? {}));
            if (result.ok) toast.success("Changes saved");
            else toast.error(result.message);
          } catch {
            toast.error("No connection to the server. Check your internet and try again.");
          }
        });
      }}
      className="p-5"
    >
      <Fields
        fields={fields}
        values={values}
        errors={errors}
        onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
      />
      <button type="submit" disabled={pending} className="btn btn-dark mt-5">
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
