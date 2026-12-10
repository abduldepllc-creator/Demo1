import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyMockCredentials } from "@/lib/auth/mock-users";
import { getAccessProblem } from "@/lib/auth/types";
import { DEMO_PASSWORD, MOCK_GENERATED_AT } from "@/lib/mock";
import { getMockStore, resetMockStore } from "@/lib/mock/store";
import { shopsNeedingAttention, totalRevenue } from "@/lib/platform/attention";
import { createShopSchema, slugify, updateSubscriptionSchema } from "@/lib/validations/platform";
import * as platform from "@/services/platform/mock";
import { PlatformError, type ShopStats } from "@/services/platform/types";

const GV = "20000000-0000-4000-8000-000000000001";
const CMH = "20000000-0000-4000-8000-000000000002";
const STARTER = "10000000-0000-4000-8000-000000000001";
const SUPER_ADMIN = "30000000-0000-4000-8000-000000000001";

const validShop = {
  name: "Corner Café",
  slug: "corner-cafe",
  email: "",
  phone: "",
  address: "",
  currency: "usd", // ignored: the platform always uses PKR
  taxRate: "7.5",
  receiptPrefix: "cc",
  planId: STARTER,
  trialDays: "14",
  ownerName: "Ali Khan",
  ownerEmail: "Ali.Khan@Example.com",
  ownerPassword: "Secret123",
};

beforeEach(() => resetMockStore());

describe("validation", () => {
  it("slugify makes URL-safe slugs", () => {
    expect(slugify("Green Valley Grocery!")).toBe("green-valley-grocery");
    expect(slugify("  Café  Déjà Vu ")).toBe("cafe-deja-vu");
  });

  it("createShopSchema normalises input", () => {
    const parsed = createShopSchema.parse(validShop);
    expect(parsed).not.toHaveProperty("currency");
    expect(parsed.receiptPrefix).toBe("CC");
    expect(parsed.taxRate).toBe(7.5);
    expect(parsed.ownerEmail).toBe("ali.khan@example.com");
    expect(parsed.email).toBeNull();
  });

  it("createShopSchema rejects weak passwords and bad slugs", () => {
    const result = createShopSchema.safeParse({
      ...validShop,
      slug: "Bad Slug",
      ownerPassword: "short",
    });
    expect(result.success).toBe(false);
    const fields = result.error!.issues.map((i) => i.path[0]);
    expect(fields).toContain("slug");
    expect(fields).toContain("ownerPassword");
  });

  it("subscription period end becomes end of day UTC", () => {
    const parsed = updateSubscriptionSchema.parse({
      shopId: GV,
      planId: STARTER,
      status: "active",
      periodEnd: "2027-01-31",
    });
    expect(parsed.periodEnd).toBe("2027-01-31T23:59:59.000Z");
  });
});

describe("shop stats", () => {
  it("lists every shop with plan and counts", async () => {
    const shops = await platform.listShopStats();
    expect(shops.map((s) => s.name)).toEqual([
      "City Mobile Hub",
      "Green Valley Grocery",
      "Sunset Bakery",
    ]);
    const gv = shops.find((s) => s.shopId === GV)!;
    expect(gv.planName).toBe("Pro");
    expect(gv.staffCount).toBe(3);
    expect(gv.productCount).toBe(13);
  });

  it("counts only completed sales (voided excluded), same as get_platform_stats()", async () => {
    const gv = (await platform.listShopStats()).find((s) => s.shopId === GV)!;
    // Matches the database test in scripts/db/check.mjs.
    expect(gv.salesCount30d).toBe(5);
    expect(gv.revenue30d).toBe(5307.75);
  });
});

describe("mock timestamps stay current", () => {
  afterEach(() => vi.useRealTimers());

  it("figures are the same 90 days after the mock data was generated", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse(MOCK_GENERATED_AT) + 90 * 864e5);
    resetMockStore();

    const gv = (await platform.listShopStats()).find((s) => s.shopId === GV)!;
    expect(gv.salesCount30d).toBe(5);
    expect(gv.revenue30d).toBe(5307.75);
    // City Mobile's trial still ends in the future.
    const cmh = (await platform.listShopStats()).find((s) => s.shopId === CMH)!;
    expect(Date.parse(cmh.periodEnd!)).toBeGreaterThan(Date.now());
  });
});

describe("createShop", () => {
  it("creates shop, subscription and owner who can sign in with the chosen password", async () => {
    const input = createShopSchema.parse(validShop);
    const { shopId, ownerId } = await platform.createShop(input);

    const detail = await platform.getShopDetail(shopId);
    expect(detail?.shop.status).toBe("active");
    expect(detail?.shop.currency).toBe("PKR"); // even though the form sent "usd"
    expect(detail?.subscription?.status).toBe("trialing");
    expect(detail?.staff).toEqual([
      {
        id: ownerId,
        fullName: "Ali Khan",
        email: "ali.khan@example.com",
        role: "shop_admin",
        isActive: true,
      },
    ]);

    const user = verifyMockCredentials("ali.khan@example.com", "Secret123");
    expect(user?.role).toBe("shop_admin");
    expect(user?.shop?.id).toBe(shopId);
    // The demo password must NOT work for accounts created in the app.
    expect(verifyMockCredentials("ali.khan@example.com", DEMO_PASSWORD)).toBeNull();
  });

  it("no trial → active subscription for one month", async () => {
    const { shopId } = await platform.createShop(
      createShopSchema.parse({ ...validShop, trialDays: "0" }),
    );
    const sub = (await platform.getShopDetail(shopId))!.subscription!;
    expect(sub.status).toBe("active");
    const days =
      (Date.parse(sub.current_period_end) - Date.parse(sub.current_period_start)) / 864e5;
    expect(days).toBeGreaterThanOrEqual(28);
    expect(days).toBeLessThanOrEqual(31);
  });

  it("rejects a duplicate slug and a duplicate owner email", async () => {
    await expect(
      platform.createShop(createShopSchema.parse({ ...validShop, slug: "green-valley-grocery" })),
    ).rejects.toMatchObject({ field: "slug" });
    await expect(
      platform.createShop(
        createShopSchema.parse({ ...validShop, ownerEmail: "owner.greenvalley@example.com" }),
      ),
    ).rejects.toBeInstanceOf(PlatformError);
  });
});

describe("suspend / reactivate", () => {
  it("suspending blocks the shop's users; reactivating restores them", async () => {
    await platform.setShopStatus(GV, "suspended");
    const cashier = verifyMockCredentials("cashier1.greenvalley@example.com", DEMO_PASSWORD)!;
    expect(getAccessProblem(cashier)).toBe("shop_suspended");

    await platform.setShopStatus(GV, "active");
    const again = verifyMockCredentials("cashier1.greenvalley@example.com", DEMO_PASSWORD)!;
    expect(getAccessProblem(again)).toBeNull();
  });

  it("other shops are unaffected", async () => {
    await platform.setShopStatus(GV, "suspended");
    const other = verifyMockCredentials("owner.citymobile@example.com", DEMO_PASSWORD)!;
    expect(getAccessProblem(other)).toBeNull();
  });
});

describe("deleteShop", () => {
  it("removes the shop and all its rows, and its users can no longer sign in", async () => {
    await platform.deleteShop(CMH);
    const db = getMockStore();
    for (const table of [
      "subscriptions",
      "profiles",
      "categories",
      "products",
      "product_costs",
      "customers",
      "shifts",
      "sales",
      "sale_items",
      "sale_item_costs",
      "inventory_movements",
      "activity_logs",
    ] as const) {
      expect(
        db[table].filter((row) => row.shop_id === CMH),
        table,
      ).toHaveLength(0);
    }
    expect(db.shops.some((s) => s.id === CMH)).toBe(false);
    expect(verifyMockCredentials("owner.citymobile@example.com", DEMO_PASSWORD)).toBeNull();
    // Other shops keep their data.
    expect(db.products.filter((p) => p.shop_id === GV)).toHaveLength(13);
  });
});

describe("subscriptions and activity", () => {
  it("updates plan, status and period end; rejects an end before the start", async () => {
    await platform.updateSubscription({
      shopId: CMH,
      planId: "10000000-0000-4000-8000-000000000002",
      status: "active",
      periodEnd: "2099-01-31T23:59:59.000Z",
    });
    const detail = (await platform.getShopDetail(CMH))!;
    expect(detail.plan?.name).toBe("Pro");
    expect(detail.subscription?.status).toBe("active");

    await expect(
      platform.updateSubscription({
        shopId: CMH,
        planId: STARTER,
        status: "active",
        periodEnd: "2000-01-01T23:59:59.000Z",
      }),
    ).rejects.toMatchObject({ field: "periodEnd" });
  });

  it("logs activity newest-first, filters by shop and paginates", async () => {
    await platform.logActivity({ actorId: SUPER_ADMIN, shopId: GV, action: "test.event" });
    const all = await platform.listActivity({ pageSize: 3 });
    expect(all.entries[0].action).toBe("test.event");
    expect(all.entries[0].actor?.fullName).toBe("Platform Owner");
    expect(all.entries).toHaveLength(3);
    expect(all.total).toBe(7);

    const gvOnly = await platform.listActivity({ shopId: GV });
    expect(gvOnly.entries.every((e) => e.shop?.id === GV)).toBe(true);
  });
});

describe("attention rules", () => {
  const base: ShopStats = {
    shopId: "x",
    name: "X",
    slug: "x",
    status: "active",
    createdAt: "",
    planName: "Pro",
    subscriptionStatus: "active",
    periodEnd: null,
    staffCount: 0,
    productCount: 0,
    salesCount30d: 0,
    revenue30d: 0,
    lastSaleAt: null,
  };
  const now = Date.parse("2026-12-10T00:00:00Z");

  it("flags suspended, past due and soon-ending periods; ignores healthy shops", () => {
    const shops: ShopStats[] = [
      { ...base, shopId: "ok", periodEnd: "2027-02-01T00:00:00Z" },
      { ...base, shopId: "susp", status: "suspended", periodEnd: "2027-02-01T00:00:00Z" },
      { ...base, shopId: "due", subscriptionStatus: "past_due", periodEnd: "2026-11-01T00:00:00Z" },
      {
        ...base,
        shopId: "trial",
        subscriptionStatus: "trialing",
        periodEnd: "2026-12-14T00:00:00Z",
      },
    ];
    const result = Object.fromEntries(
      shopsNeedingAttention(shops, now).map((a) => [a.shop.shopId, a.reasons]),
    );
    expect(result.ok).toBeUndefined();
    expect(result.susp).toEqual(["Suspended"]);
    expect(result.due).toEqual(["Payment past due", "Billing period has ended"]);
    expect(result.trial).toEqual(["Trial ends within 7 days"]);
  });

  it("totals revenue across all shops, rounded to paisa", () => {
    expect(
      totalRevenue([
        { ...base, revenue30d: 10.1 },
        { ...base, revenue30d: 0.2 },
        { ...base, revenue30d: 5 },
      ]),
    ).toBe(15.3);
    expect(totalRevenue([])).toBe(0);
  });
});

describe("billing dates", () => {
  it("show the stored calendar day in any server time zone", async () => {
    const { formatBillingDate } = await import("@/lib/utils/format");
    // Stored as end-of-day UTC; must not become "Jan 1, 2100" at UTC+5.
    expect(formatBillingDate("2099-12-31T23:59:59.000Z")).toBe("Dec 31, 2099");
  });
});
