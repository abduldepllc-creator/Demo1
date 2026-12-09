/**
 * Sale maths, IDENTICAL to the create_sale() database function
 * (supabase/migrations/20261209000005_business_functions.sql):
 *
 *   gross    = round(unit price × quantity, 2)
 *   discount = round(discount amount, 2)            (must be ≤ gross)
 *   tax      = round((gross − discount) × tax rate ÷ 100, 2)
 *   line     = gross − discount + tax
 *   total    = Σ gross − Σ discount + Σ tax
 *
 * Used by the checkout screen (live totals) and by the mock sale, so what the
 * cashier sees is exactly what the database charges. A unit test runs the
 * same carts through this file and through the real database function.
 *
 * No server-only imports: this file is also bundled for the browser.
 */

/**
 * Round half away from zero to `decimals` places, like Postgres round().
 * Plain Math.round(x * 100) / 100 is wrong for values such as 1.005, which is
 * stored as 1.00499999… in binary floating point.
 */
export function roundDecimal(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  const scaled = Number((Math.abs(value) * factor).toPrecision(12));
  return (Math.sign(value) * Math.round(scaled)) / factor;
}

export const roundMoney = (value: number) => roundDecimal(value, 2);
export const roundQuantity = (value: number) => roundDecimal(value, 3);

export type PricedLine = {
  gross: number;
  discount: number;
  taxRate: number;
  tax: number;
  lineTotal: number;
};

export function priceLine(
  unitPrice: number,
  quantity: number,
  discountAmount: number,
  taxRate: number,
): PricedLine {
  const gross = roundMoney(unitPrice * quantity);
  const discount = roundMoney(discountAmount);
  const tax = roundMoney(((gross - discount) * taxRate) / 100);
  return { gross, discount, taxRate, tax, lineTotal: roundMoney(gross - discount + tax) };
}

export type SaleTotals = {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
};

export function sumLines(lines: PricedLine[]): SaleTotals {
  const subtotal = roundMoney(lines.reduce((s, l) => s + l.gross, 0));
  const discountTotal = roundMoney(lines.reduce((s, l) => s + l.discount, 0));
  const taxTotal = roundMoney(lines.reduce((s, l) => s + l.tax, 0));
  return {
    subtotal,
    discountTotal,
    taxTotal,
    total: roundMoney(subtotal - discountTotal + taxTotal),
  };
}

/** Same check as create_sale(): discount as a % of the line's gross. */
export function exceedsDiscountLimit(gross: number, discount: number, maxPercent: number): boolean {
  return gross > 0 && (discount / gross) * 100 > maxPercent + 1e-9;
}

/** Largest discount amount allowed on a line (rounded down to the cent). */
export function maxDiscountFor(gross: number, maxPercent: number): number {
  return Math.floor(roundDecimal((gross * maxPercent) / 100, 6) * 100) / 100;
}

/** Units sold in whole pieces; anything else (kg, l, m, …) allows decimals. */
const WHOLE_UNITS = new Set(["pcs", "pack", "box", "job"]);
export const allowsDecimalQuantity = (unit: string) => !WHOLE_UNITS.has(unit);
