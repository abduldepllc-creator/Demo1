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
  customerName: string;
  city: string;
  subtotal: number;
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
