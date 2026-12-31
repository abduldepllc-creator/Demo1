/** Shapes returned by the functions in supabase/migrations. */

export type StoreSettings = {
  shippingFee: number;
  freeShippingThreshold: number | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  announcements: string[];
  /** Set only while the end is in the future. */
  saleEndsAt: string | null;
  /** The fewest and the most days a delivery takes. */
  deliveryDays: [number, number];
  /** Open payment methods with the account details the customer needs. */
  payments: Partial<Record<PaymentMethod, string>>;
};

export type Category = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
};

export type CategoryNode = Category & { children: CategoryNode[] };

export type ProductImage = { url: string; alt: string };

export type ProductOptions = Record<string, string>;

export type ProductCardData = {
  id: string;
  name: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  shortDescription: string | null;
  images: ProductImage[];
  inStock: boolean;
  /** Set only when the product has nothing to choose. */
  singleVariantId: string | null;
  /** Average of the approved reviews, or null without any. */
  rating: number | null;
  reviewCount: number;
};

export type ProductVariant = {
  id: string;
  sku: string | null;
  options: ProductOptions;
  price: number;
  stock: number;
};

export type Product = ProductCardData & {
  description: string | null;
  specs: Record<string, string>;
  variants: ProductVariant[];
  category: { name: string; slug: string };
};

export type ProductList = { items: ProductCardData[]; total: number };

export type ProductSort =
  "newest" | "best-selling" | "top-rated" | "price-asc" | "price-desc" | "relevance";

export type ProductQuery = {
  category?: string;
  search?: string;
  min?: number;
  max?: number;
  inStock?: boolean;
  onSale?: boolean;
  featured?: boolean;
  slugs?: string[];
  exclude?: string;
  sort?: ProductSort;
  limit?: number;
  offset?: number;
};

/** A cart line with its current price and stock. */
export type CartVariant = {
  variantId: string;
  slug: string;
  name: string;
  options: ProductOptions;
  price: number;
  stock: number;
  image: string | null;
};

export type OrderStatus = "pending" | "confirmed" | "shipped" | "delivered" | "cancelled";

export type PaymentMethod = "cod" | "bank" | "easypaisa" | "jazzcash";
export type PaymentStatus = "unpaid" | "paid";
export type OrderEvent = { event: OrderStatus | PaymentStatus; at: string };

export type Order = {
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  /** How the order came in. "phone" is entered by the shop. */
  channel: "website" | "whatsapp" | "phone";
  courier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  cancelledBy: "customer" | "shop" | null;
  updatedAt: string;
  history: OrderEvent[];
  customerName: string;
  city: string;
  subtotal: number;
  couponCode: string | null;
  discount: number;
  shippingFee: number;
  total: number;
  createdAt: string;
  items: {
    /** Null when the product was deleted. */
    variantId: string | null;
    slug: string | null;
    name: string;
    options: ProductOptions;
    image: string | null;
    unitPrice: number;
    quantity: number;
  }[];
};

export type Review = {
  id: string;
  name: string;
  rating: number;
  comment: string;
  verified: boolean;
  reply: string | null;
  createdAt: string;
};

export type StoreReview = Review & { product: { name: string; slug: string; image: string | null } };

export type Theme = "navy" | "orange" | "light";

export type Banner = {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  theme: Theme;
};

export type Popup = {
  id: string;
  type: "promo" | "coupon" | "newsletter";
  title: string;
  body: string | null;
  imageUrl: string | null;
  couponCode: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  position: "center" | "corner" | "bar";
  theme: Theme;
  trigger: "delay" | "scroll" | "exit";
  triggerValue: number;
  frequency: "always" | "session" | "day" | "once";
  pages: "all" | "home" | "products" | "cart";
  version: number;
};

export type CouponCheck =
  | { ok: true; code: string; discount: number }
  | {
      ok: false;
      reason: "NOT_FOUND" | "EXPIRED" | "USED_UP" | "MIN_SUBTOTAL";
      minSubtotal?: number;
    };
