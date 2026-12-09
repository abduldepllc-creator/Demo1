import type { Receipt as ReceiptData } from "@/services/pos/types";

const PAYMENT: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  mobile: "Mobile",
  other: "Other",
};

/**
 * A till receipt, sized for 80 mm thermal printers and readable on screen.
 * Contains no cost or profit: cashiers can view and reprint it.
 */
export function Receipt({ data }: { data: ReceiptData }) {
  const { sale, items, shop } = data;
  const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: shop.currency });
  const money = (n: number) => fmt.format(n);
  const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(sale.created_at),
  );

  return (
    <article
      aria-label={`Receipt ${sale.receipt_number}`}
      className="receipt mx-auto w-full max-w-[80mm] bg-white p-4 font-mono text-[12px] leading-snug text-black shadow-sm ring-1 ring-slate-200 print:max-w-none print:p-0 print:shadow-none print:ring-0"
    >
      <header className="text-center">
        <h1 className="text-[15px] font-bold">{shop.name}</h1>
        {shop.address ? <p>{shop.address}</p> : null}
        {shop.phone ? <p>{shop.phone}</p> : null}
      </header>

      <div className="my-2 border-t border-dashed border-black" />
      <p className="flex justify-between">
        <span>Receipt</span>
        <span className="font-bold">{sale.receipt_number}</span>
      </p>
      <p className="flex justify-between">
        <span>Date</span>
        <span>{when}</span>
      </p>
      {data.cashierName ? (
        <p className="flex justify-between">
          <span>Served by</span>
          <span>{data.cashierName}</span>
        </p>
      ) : null}
      {data.customerName ? (
        <p className="flex justify-between">
          <span>Customer</span>
          <span>{data.customerName}</span>
        </p>
      ) : null}
      {sale.status === "voided" ? (
        <p className="mt-1 border border-black text-center font-bold">*** VOIDED ***</p>
      ) : null}

      <div className="my-2 border-t border-dashed border-black" />
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id}>
            <p>{item.product_name}</p>
            <p className="flex justify-between pl-2">
              <span>
                {item.quantity} × {money(item.unit_price)}
              </span>
              <span>{money(item.unit_price * item.quantity)}</span>
            </p>
            {item.discount_amount > 0 ? (
              <p className="flex justify-between pl-2">
                <span>Discount</span>
                <span>−{money(item.discount_amount)}</span>
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="my-2 border-t border-dashed border-black" />
      <dl className="space-y-0.5">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{money(sale.subtotal)}</dd>
        </div>
        {sale.discount_total > 0 ? (
          <div className="flex justify-between">
            <dt>Discounts</dt>
            <dd>−{money(sale.discount_total)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt>Tax</dt>
          <dd>{money(sale.tax_total)}</dd>
        </div>
        <div className="flex justify-between text-[14px] font-bold">
          <dt>TOTAL</dt>
          <dd>{money(sale.total)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Paid ({PAYMENT[sale.payment_method]})</dt>
          <dd>{money(sale.amount_paid)}</dd>
        </div>
        {sale.change_due > 0 ? (
          <div className="flex justify-between">
            <dt>Change</dt>
            <dd>{money(sale.change_due)}</dd>
          </div>
        ) : null}
      </dl>

      {shop.receiptFooter ? (
        <>
          <div className="my-2 border-t border-dashed border-black" />
          <p className="text-center">{shop.receiptFooter}</p>
        </>
      ) : null}
    </article>
  );
}
