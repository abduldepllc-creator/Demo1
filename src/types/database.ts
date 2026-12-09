/**
 * Database types for the Supabase client.
 *
 * Hand-written to match supabase/migrations, in the same format the Supabase
 * CLI generates. Once a Supabase project is linked, replace this file with the
 * generated version:
 *
 *   npm run db:types
 *
 * Postgres numeric columns are typed as `number` (PostgREST returns them as
 * JSON numbers). Timestamps are ISO strings.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type ShopRow = {
  id: string;
  name: string;
  slug: string;
  status: Database["public"]["Enums"]["shop_status"];
  email: string | null;
  phone: string | null;
  address: string | null;
  currency: string;
  tax_rate: number;
  receipt_prefix: string;
  receipt_footer: string | null;
  next_receipt_number: number;
  allow_negative_stock: boolean;
  created_at: string;
  updated_at: string;
};

type ShiftRow = {
  id: string;
  shop_id: string;
  cashier_id: string | null;
  status: Database["public"]["Enums"]["shift_status"];
  opening_cash: number;
  expected_cash: number | null;
  closing_cash: number | null;
  notes: string | null;
  opened_at: string;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
};

type SaleRow = {
  id: string;
  shop_id: string;
  receipt_number: string;
  cashier_id: string | null;
  shift_id: string | null;
  customer_id: string | null;
  status: Database["public"]["Enums"]["sale_status"];
  payment_method: Database["public"]["Enums"]["payment_method"];
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total: number;
  amount_paid: number;
  change_due: number;
  notes: string | null;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
  created_at: string;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "13";
  };
  public: {
    Tables: {
      plans: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          price_monthly: number;
          max_cashiers: number | null;
          max_products: number | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          price_monthly?: number;
          max_cashiers?: number | null;
          max_products?: number | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["plans"]["Insert"]>;
        Relationships: [];
      };
      shops: {
        Row: ShopRow;
        Insert: {
          id?: string;
          name: string;
          slug: string;
          status?: Database["public"]["Enums"]["shop_status"];
          email?: string | null;
          phone?: string | null;
          address?: string | null;
          currency?: string;
          tax_rate?: number;
          receipt_prefix?: string;
          receipt_footer?: string | null;
          next_receipt_number?: number;
          allow_negative_stock?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["shops"]["Insert"]>;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          shop_id: string;
          plan_id: string;
          status: Database["public"]["Enums"]["subscription_status"];
          current_period_start: string;
          current_period_end: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          shop_id: string;
          plan_id: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          current_period_start?: string;
          current_period_end: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["subscriptions"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "subscriptions_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: true;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          id: string;
          shop_id: string | null;
          role: Database["public"]["Enums"]["app_role"];
          email: string;
          full_name: string;
          phone: string | null;
          is_active: boolean;
          max_discount_percent: number;
          created_at: string;
          updated_at: string;
        };
        // Profiles are created by a database trigger, not inserted by the app.
        Insert: {
          id: string;
          shop_id?: string | null;
          role: Database["public"]["Enums"]["app_role"];
          email: string;
          full_name?: string;
          phone?: string | null;
          is_active?: boolean;
          max_discount_percent?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "profiles_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          id: string;
          shop_id: string;
          name: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          shop_id: string;
          name: string;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "categories_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          id: string;
          shop_id: string;
          category_id: string | null;
          name: string;
          sku: string | null;
          barcode: string | null;
          description: string | null;
          unit: string;
          sell_price: number;
          tax_rate: number | null;
          stock_quantity: number;
          low_stock_threshold: number;
          track_stock: boolean;
          image_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        // stock_quantity is omitted on purpose: stock changes only through
        // inventory_movements (enforced by a trigger).
        Insert: {
          id?: string;
          shop_id: string;
          category_id?: string | null;
          name: string;
          sku?: string | null;
          barcode?: string | null;
          description?: string | null;
          unit?: string;
          sell_price: number;
          tax_rate?: number | null;
          low_stock_threshold?: number;
          track_stock?: boolean;
          image_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "products_shop_id_category_id_fkey";
            columns: ["shop_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["shop_id", "id"];
          },
        ];
      };
      product_costs: {
        Row: {
          product_id: string;
          shop_id: string;
          cost_price: number;
          updated_at: string;
        };
        Insert: {
          product_id: string;
          shop_id: string;
          cost_price?: number;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["product_costs"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "product_costs_shop_id_product_id_fkey";
            columns: ["shop_id", "product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["shop_id", "id"];
          },
        ];
      };
      customers: {
        Row: {
          id: string;
          shop_id: string;
          name: string;
          phone: string | null;
          email: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          shop_id: string;
          name: string;
          phone?: string | null;
          email?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["customers"]["Insert"]>;
        Relationships: [];
      };
      // Written only through open_shift / close_shift.
      shifts: {
        Row: ShiftRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "shifts_shop_id_cashier_id_fkey";
            columns: ["shop_id", "cashier_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["shop_id", "id"];
          },
        ];
      };
      // Written only through create_sale / void_sale.
      sales: {
        Row: SaleRow;
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "sales_shop_id_cashier_id_fkey";
            columns: ["shop_id", "cashier_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["shop_id", "id"];
          },
          {
            foreignKeyName: "sales_shop_id_shift_id_fkey";
            columns: ["shop_id", "shift_id"];
            isOneToOne: false;
            referencedRelation: "shifts";
            referencedColumns: ["shop_id", "id"];
          },
          {
            foreignKeyName: "sales_shop_id_customer_id_fkey";
            columns: ["shop_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["shop_id", "id"];
          },
          {
            foreignKeyName: "sales_voided_by_fkey";
            columns: ["voided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      sale_items: {
        Row: {
          id: string;
          sale_id: string;
          shop_id: string;
          product_id: string | null;
          product_name: string;
          unit_price: number;
          quantity: number;
          discount_amount: number;
          tax_rate: number;
          tax_amount: number;
          line_total: number;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "sale_items_shop_id_sale_id_fkey";
            columns: ["shop_id", "sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["shop_id", "id"];
          },
          {
            foreignKeyName: "sale_items_shop_id_product_id_fkey";
            columns: ["shop_id", "product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["shop_id", "id"];
          },
        ];
      };
      sale_item_costs: {
        Row: {
          sale_item_id: string;
          shop_id: string;
          unit_cost: number;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "sale_item_costs_shop_id_sale_item_id_fkey";
            columns: ["shop_id", "sale_item_id"];
            isOneToOne: true;
            referencedRelation: "sale_items";
            referencedColumns: ["shop_id", "id"];
          },
        ];
      };
      inventory_movements: {
        Row: {
          id: string;
          shop_id: string;
          product_id: string;
          movement_type: Database["public"]["Enums"]["inventory_movement_type"];
          quantity_change: number;
          sale_id: string | null;
          note: string | null;
          created_by: string | null;
          created_at: string;
        };
        // The app records only manual movements (purchase/adjustment/damage).
        Insert: {
          id?: string;
          shop_id: string;
          product_id: string;
          movement_type: "purchase" | "adjustment" | "damage";
          quantity_change: number;
          note?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "inventory_movements_shop_id_product_id_fkey";
            columns: ["shop_id", "product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["shop_id", "id"];
          },
          {
            foreignKeyName: "inventory_movements_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_logs: {
        Row: {
          id: string;
          shop_id: string | null;
          actor_id: string | null;
          action: string;
          entity_type: string | null;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          shop_id?: string | null;
          actor_id: string;
          action: string;
          entity_type?: string | null;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "activity_logs_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_role: {
        Args: never;
        Returns: Database["public"]["Enums"]["app_role"];
      };
      current_shop_id: {
        Args: never;
        Returns: string;
      };
      is_super_admin: {
        Args: never;
        Returns: boolean;
      };
      is_shop_admin: {
        Args: never;
        Returns: boolean;
      };
      open_shift: {
        Args: { p_opening_cash?: number };
        Returns: ShiftRow;
      };
      close_shift: {
        Args: { p_counted_cash: number; p_notes?: string };
        Returns: ShiftRow;
      };
      create_sale: {
        Args: {
          p_items: Json;
          p_payment_method: Database["public"]["Enums"]["payment_method"];
          p_amount_paid: number;
          p_customer_id?: string;
          p_notes?: string;
        };
        Returns: SaleRow;
      };
      void_sale: {
        Args: { p_sale_id: string; p_reason: string };
        Returns: SaleRow;
      };
      get_platform_stats: {
        Args: never;
        Returns: {
          shop_id: string;
          shop_name: string;
          shop_status: Database["public"]["Enums"]["shop_status"];
          plan_name: string | null;
          subscription_status: Database["public"]["Enums"]["subscription_status"] | null;
          current_period_end: string | null;
          staff_count: number;
          product_count: number;
          sales_count_30d: number;
          revenue_30d: number;
          last_sale_at: string | null;
        }[];
      };
    };
    Enums: {
      app_role: "super_admin" | "shop_admin" | "cashier";
      shop_status: "active" | "suspended";
      subscription_status: "trialing" | "active" | "past_due" | "cancelled" | "expired";
      payment_method: "cash" | "card" | "mobile" | "other";
      sale_status: "completed" | "voided";
      shift_status: "open" | "closed";
      inventory_movement_type: "purchase" | "adjustment" | "damage" | "sale" | "sale_void";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

// ---------------------------------------------------------------------------
// Helper types (same names as the Supabase CLI output)
// ---------------------------------------------------------------------------
type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin", "shop_admin", "cashier"],
      shop_status: ["active", "suspended"],
      subscription_status: ["trialing", "active", "past_due", "cancelled", "expired"],
      payment_method: ["cash", "card", "mobile", "other"],
      sale_status: ["completed", "voided"],
      shift_status: ["open", "closed"],
      inventory_movement_type: ["purchase", "adjustment", "damage", "sale", "sale_void"],
    },
  },
} as const;
