import { z } from "zod";
import { requiredNumber } from "./number";
import { Constants } from "@/types/database";

/** Input of the "Complete sale" action. Everything is re-checked by create_sale(). */
export const saleRequestSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.uuid(),
        quantity: z.number().gt(0).max(1_000_000),
        discountAmount: z.number().min(0).max(99_999_999),
      }),
    )
    .min(1, "The cart is empty")
    .max(500, "Too many lines in one sale"),
  paymentMethod: z.enum(Constants.public.Enums.payment_method),
  amountPaid: z.number().min(0).max(99_999_999),
  customerId: z.uuid().nullable(),
  notes: z.string().trim().max(300).nullable(),
});

const cash = (label: string) =>
  requiredNumber(`Enter the ${label}`).pipe(
    z.number().min(0, "Cannot be negative").max(99_999_999, "Too large"),
  );

export const openShiftSchema = z.object({ openingCash: cash("cash in the drawer") });

export const closeShiftSchema = z.object({
  countedCash: cash("cash you counted"),
  notes: z
    .string()
    .trim()
    .max(300)
    .optional()
    .transform((v) => (v ? v : null)),
});
