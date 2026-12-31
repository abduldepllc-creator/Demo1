import type {
  Order,
  OrderEvent,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Popup,
  ProductOptions,
  Theme,
} from "./index";

/** Admin data uses the database column names. */

export type Page<T> = { items: T[]; total: number };

export type Pulse = {
  pendingOrders: number;
  unreadMessages: number;
  pendingReviews: number;
  /** Customers waiting for something that is back in stock. */
  stockRequests: number;
  latestOrder: { id: string; number: string; name: string; total: number } | null;
  latestCancelled: { id: string; number: string; name: string } | null;
  // Only compared with the last answer, to notice changes.
  ordersChanged: string | null;
  requestsChanged: string | null;
  subscribers: number;
  catalog: number;
};

export type OrderRow = {
  id: string;
  order_number: string;
  customer_name: string;
  phone: string;
  city: string;
  total: number;
  status: OrderStatus;
  channel: Order["channel"];
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  courier: string | null;
  tracking_number: string | null;
  created_at: string;
  items: number;
};

export type Dashboard = {
  revenue: number;
  orders: number;
  average: number;
  customers: number;
  previousRevenue: number;
  previousOrders: number;
  daily: { day: string; total: number; orders: number }[];
  statuses: Partial<Record<OrderStatus, number>>;
  topProducts: { id: string | null; name: string; image: string | null; quantity: number; revenue: number }[];
  lowStock: { id: string; name: string; options: ProductOptions; stock: number }[];
  recentOrders: Pick<
    OrderRow,
    "id" | "order_number" | "customer_name" | "city" | "total" | "status" | "created_at"
  >[];
};

export type Profit = {
  sales: number;
  discounts: number;
  cost: number;
  delivery: number;
  profit: number;
  previousProfit: number;
  /** Sold pieces without a cost price. They are in none of the other numbers. */
  unknownPieces: number;
  unknownSales: number;
  /** `total` is the profit of the day. */
  daily: Dashboard["daily"];
  products: {
    id: string | null;
    name: string;
    image: string | null;
    quantity: number;
    sales: number;
    cost: number;
    profit: number;
  }[];
  missing: {
    total: number;
    items: { id: string; name: string; price: number; image: string | null; sold: number }[];
  };
};

export type AdminOrder = {
  id: string;
  order_number: string;
  status: OrderStatus;
  channel: Order["channel"];
  customer_name: string;
  phone: string;
  email: string | null;
  address: string;
  city: string;
  province: string;
  notes: string | null;
  admin_note: string | null;
  subtotal: number;
  coupon_code: string | null;
  discount: number;
  shipping_fee: number;
  total: number;
  created_at: string;
  updated_at: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  courier: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  /** What the courier charged, or null for the same as the delivery fee. */
  delivery_cost: number | null;
  cancelled_by: Order["cancelledBy"];
  history: OrderEvent[];
  previous_orders: number;
  items: {
    id: string;
    product_id: string | null;
    product_name: string;
    options: ProductOptions;
    image_url: string | null;
    unit_price: number;
    /** The cost on the day of the sale, or null while it is not known. */
    unit_cost: number | null;
    quantity: number;
  }[];
};

export type ProductRow = {
  id: string;
  name: string;
  slug: string;
  price: number;
  compare_at_price: number | null;
  is_active: boolean;
  is_featured: boolean;
  category_name: string;
  stock: number;
  variants: number;
  image: string | null;
};

export type AdminProduct = {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  cost: number | null;
  specs: Record<string, string>;
  keywords: string;
  is_featured: boolean;
  is_active: boolean;
  updated_at: string;
  images: { url: string; alt: string | null }[];
  variants: {
    id: string;
    sku: string | null;
    options: ProductOptions;
    price: number | null;
    /** Only when it differs from the product. */
    cost: number | null;
    stock: number;
  }[];
};

export type FoundVariant = {
  id: string;
  name: string;
  sku: string | null;
  options: ProductOptions;
  price: number;
  stock: number;
  image: string | null;
};

export type StockRequestRow = {
  id: string;
  phone: string;
  is_done: boolean;
  created_at: string;
  product_id: string;
  product_name: string;
  slug: string;
  options: ProductOptions;
  stock: number;
  image: string | null;
};

export type InventoryRow = {
  id: string;
  product_id: string;
  name: string;
  sku: string | null;
  options: ProductOptions;
  stock: number;
  image: string | null;
};

export type CustomerRow = {
  phone: string;
  name: string;
  email: string | null;
  city: string;
  orders: number;
  spent: number;
  last_order: string;
};

type Row = { id: string; created_at: string };

export type CategoryRow = Row & {
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  product_count: number;
};

export type CouponRow = Row & {
  code: string;
  type: "percent" | "fixed";
  value: number;
  min_subtotal: number;
  max_discount: number | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
};

export type BannerRow = Row & {
  title: string;
  subtitle: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_href: string | null;
  theme: Theme;
  sort_order: number;
  is_active: boolean;
};

export type PopupRow = Row & {
  name: string;
  type: Popup["type"];
  title: string;
  body: string | null;
  image_url: string | null;
  coupon_code: string | null;
  cta_label: string | null;
  cta_href: string | null;
  position: Popup["position"];
  theme: Theme;
  trigger: Popup["trigger"];
  trigger_value: number;
  frequency: Popup["frequency"];
  pages: Popup["pages"];
  starts_at: string | null;
  ends_at: string | null;
  sort_order: number;
  is_active: boolean;
};

export type ReviewRow = Row & {
  product_name: string;
  product_slug: string;
  name: string;
  rating: number;
  comment: string;
  is_verified: boolean;
  is_approved: boolean;
  reply: string | null;
};

export type MessageRow = Row & {
  name: string;
  phone: string;
  email: string | null;
  message: string;
  is_read: boolean;
};

export type SubscriberRow = Row & { email: string };

export type SettingsRow = {
  shipping_fee: number;
  free_shipping_threshold: number | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  tiktok_url: string | null;
  announcements: string[];
  low_stock_threshold: number;
  cod_enabled: boolean;
  bank_details: string | null;
  easypaisa_details: string | null;
  jazzcash_details: string | null;
  delivery_days_min: number;
  delivery_days_max: number;
  sale_ends_at: string | null;
};
