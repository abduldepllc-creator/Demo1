import type { OrderStatus } from "@/types";

export const ADMIN_PATH = "/admin-kktraders-pakistan";

export const orderStatuses: { value: OrderStatus; label: string; badge: string }[] = [
  { value: "pending", label: "New", badge: "bg-gold-400/25 text-[#6b4a00]" },
  { value: "confirmed", label: "Confirmed", badge: "bg-navy-700/10 text-navy-700" },
  { value: "shipped", label: "On its way", badge: "bg-[#6d3bbd]/10 text-[#5a2ea6]" },
  { value: "delivered", label: "Delivered", badge: "bg-success/10 text-success" },
  { value: "cancelled", label: "Cancelled", badge: "bg-danger/10 text-danger" },
];
