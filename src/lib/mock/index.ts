/**
 * Mock (dummy) data used while no Supabase project is connected.
 *
 * data.json is GENERATED from supabase/migrations + supabase/seed by
 * `npm run mock:generate`, so it is exactly what the real database contains
 * after seeding (same IDs, totals, stock levels). Never edit it by hand.
 *
 * Only use this through the data-access layer (src/services), never directly
 * in components, so switching to Supabase needs no UI changes.
 */
import type {
  ActivityLog,
  Category,
  Customer,
  InventoryMovement,
  Plan,
  Product,
  ProductCost,
  Profile,
  Sale,
  SaleItem,
  SaleItemCost,
  Shift,
  Shop,
  Subscription,
} from "@/types/models";
import data from "./data.json";

export type MockDatabase = {
  plans: Plan[];
  shops: Shop[];
  subscriptions: Subscription[];
  profiles: Profile[];
  categories: Category[];
  products: Product[];
  product_costs: ProductCost[];
  customers: Customer[];
  shifts: Shift[];
  sales: Sale[];
  sale_items: SaleItem[];
  sale_item_costs: SaleItemCost[];
  inventory_movements: InventoryMovement[];
  activity_logs: ActivityLog[];
};

// JSON imports type enum values as plain `string`, so compare against the row
// types with string-literal unions widened to `string`. This still makes the
// type check fail if a column is added, removed or renamed in a migration and
// the mock data is not regenerated.
type WidenEnums<T> = {
  [K in keyof T]: T[K] extends string ? string : T[K] extends string | null ? string | null : T[K];
};
type MockJsonShape = { [K in keyof MockDatabase]: WidenEnums<MockDatabase[K][number]>[] };

const { _comment, generatedAt, ...tables } = data;
void _comment;

/** When data.json was generated. All its timestamps are relative to this moment. */
export const MOCK_GENERATED_AT: string = generatedAt;

// Values come from the real database (via the seed), so enum values are valid.
export const mockDb = tables satisfies MockJsonShape as unknown as MockDatabase;

/** Password of every demo account (seed + mock mode). Development only. */
export const DEMO_PASSWORD = "Password123!";

/** Demo logins, one per role, for the login page helper and the README. */
export const DEMO_ACCOUNTS = [
  { role: "super_admin", email: "superadmin@example.com", shop: null },
  { role: "shop_admin", email: "owner.greenvalley@example.com", shop: "Green Valley Grocery" },
  { role: "cashier", email: "cashier1.greenvalley@example.com", shop: "Green Valley Grocery" },
  { role: "cashier", email: "cashier2.greenvalley@example.com", shop: "Green Valley Grocery" },
  { role: "shop_admin", email: "owner.citymobile@example.com", shop: "City Mobile Hub" },
  { role: "cashier", email: "cashier.citymobile@example.com", shop: "City Mobile Hub" },
  {
    role: "shop_admin",
    email: "owner.sunsetbakery@example.com",
    shop: "Sunset Bakery (suspended)",
  },
] as const;
