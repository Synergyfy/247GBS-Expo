import type { PlatformItem } from "@/lib/api";

export type NotificationRole = "admin" | "business" | "customer";

export type NotificationCategory = "event" | "payment" | "system" | "reward";

export interface ChsNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  read: boolean;
  createdAt: string;
  href: string;
}

const RESERVED_KEYS = new Set([
  "id",
  "kind",
  "key",
  "ownerId",
  "status",
  "createdAt",
  "updatedAt",
]);

function readText(source: Record<string, unknown>, keys: string[], fallback = ""): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return fallback;
}

function formatDate(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function platformData(record: PlatformItem | undefined): Record<string, unknown> {
  if (!record) return {};
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !RESERVED_KEYS.has(key)),
  );
}

export function mapNotificationRecord(
  record: PlatformItem,
  role: NotificationRole,
): ChsNotification {
  const source = record as Record<string, unknown>;
  const category = readText(source, ["category", "type"], "system").toLowerCase();
  return {
    id: record.id,
    title: readText(source, ["title", "subject"], record.key || "Notification"),
    message: readText(source, ["message", "body", "description"], ""),
    category:
      category === "event" || category === "payment" || category === "reward"
        ? category
        : "system",
    read: source.read === true,
    createdAt:
      readText(source, ["createdAtLabel", "date", "displayDate"], "") ||
      formatDate(record.createdAt),
    href: readText(source, ["href", "link"], `/dashboard/${role}`),
  };
}

export function dispatchNotificationsChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("chs_notifications_changed"));
}
