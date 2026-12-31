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

export type ProductSort = "newest" | "price-asc" | "price-desc" | "relevance";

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

export type Order = {
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: "cod";
  /** How the customer sent the order. */
  channel: "website" | "whatsapp";
  customerName: string;
  city: string;
  subtotal: number;
  couponCode: string | null;
  discount: number;
  shippingFee: number;
  total: number;
  createdAt: string;
  items: {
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
