import { describe, expect, it } from "vitest";
import {
  canAccess,
  getAllowedRoles,
  getPostLoginPath,
  isPublicRoute,
  matchesPrefix,
  ROLE_HOME,
} from "@/constants/routes";

describe("matchesPrefix", () => {
  it("matches the prefix itself and its sub-paths only", () => {
    expect(matchesPrefix("/shop", "/shop")).toBe(true);
    expect(matchesPrefix("/shop/products", "/shop")).toBe(true);
    expect(matchesPrefix("/shopping", "/shop")).toBe(false);
    expect(matchesPrefix("/admins", "/admin")).toBe(false);
  });
});

describe("route access rules", () => {
  it("identifies public routes", () => {
    expect(isPublicRoute("/login")).toBe(true);
    expect(isPublicRoute("/forgot-password")).toBe(true);
    expect(isPublicRoute("/shop/dashboard")).toBe(false);
    expect(isPublicRoute("/")).toBe(false);
  });

  it("super admin: /admin only", () => {
    expect(canAccess("super_admin", "/admin/dashboard")).toBe(true);
    expect(canAccess("super_admin", "/shop/dashboard")).toBe(false);
    expect(canAccess("super_admin", "/pos/checkout")).toBe(false);
  });

  it("shop admin: /shop and /pos, not /admin", () => {
    expect(canAccess("shop_admin", "/shop/products")).toBe(true);
    expect(canAccess("shop_admin", "/pos/checkout")).toBe(true);
    expect(canAccess("shop_admin", "/admin/dashboard")).toBe(false);
  });

  it("cashier: /pos only", () => {
    expect(canAccess("cashier", "/pos/checkout")).toBe(true);
    expect(canAccess("cashier", "/shop/dashboard")).toBe(false);
    expect(canAccess("cashier", "/shop/reports")).toBe(false);
    expect(canAccess("cashier", "/admin/shops")).toBe(false);
  });

  it("paths outside role areas are not role-restricted", () => {
    expect(getAllowedRoles("/unauthorized")).toBeNull();
  });

  it("every role's home page is accessible to that role", () => {
    for (const [role, home] of Object.entries(ROLE_HOME)) {
      expect(canAccess(role as keyof typeof ROLE_HOME, home)).toBe(true);
    }
  });
});

describe("getPostLoginPath (open-redirect protection)", () => {
  it("returns the requested page when the role may open it", () => {
    expect(getPostLoginPath("shop_admin", "/shop/products")).toBe("/shop/products");
    expect(getPostLoginPath("shop_admin", "/pos/checkout?x=1")).toBe("/pos/checkout?x=1");
  });

  it("falls back to the role home when the role may not open it", () => {
    expect(getPostLoginPath("cashier", "/shop/reports")).toBe("/pos/checkout");
    expect(getPostLoginPath("cashier", "/admin/shops")).toBe("/pos/checkout");
  });

  it("rejects external and protocol-relative URLs", () => {
    for (const next of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "",
    ]) {
      expect(getPostLoginPath("super_admin", next)).toBe("/admin/dashboard");
    }
  });

  it("rejects public pages and pages outside role areas", () => {
    expect(getPostLoginPath("cashier", "/login")).toBe("/pos/checkout");
    expect(getPostLoginPath("cashier", "/unauthorized")).toBe("/pos/checkout");
  });

  it("uses the role home when no next path is given", () => {
    expect(getPostLoginPath("super_admin", undefined)).toBe("/admin/dashboard");
    expect(getPostLoginPath("shop_admin", null)).toBe("/shop/dashboard");
  });
});
