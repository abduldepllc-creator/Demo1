// Friendly names for database rows. Import these in app code instead of the
// long Database["public"]["Tables"][...] form.
import type { Enums, Tables } from "./database";

export type Plan = Tables<"plans">;
export type Shop = Tables<"shops">;
export type Subscription = Tables<"subscriptions">;
export type Profile = Tables<"profiles">;
export type Category = Tables<"categories">;
export type Product = Tables<"products">;
export type ProductCost = Tables<"product_costs">;
export type Customer = Tables<"customers">;
export type Shift = Tables<"shifts">;
export type Sale = Tables<"sales">;
export type SaleItem = Tables<"sale_items">;
export type SaleItemCost = Tables<"sale_item_costs">;
export type InventoryMovement = Tables<"inventory_movements">;
export type ActivityLog = Tables<"activity_logs">;

export type AppRole = Enums<"app_role">;
export type ShopStatus = Enums<"shop_status">;
export type SubscriptionStatus = Enums<"subscription_status">;
export type PaymentMethod = Enums<"payment_method">;
export type SaleStatus = Enums<"sale_status">;
export type ShiftStatus = Enums<"shift_status">;
export type InventoryMovementType = Enums<"inventory_movement_type">;
