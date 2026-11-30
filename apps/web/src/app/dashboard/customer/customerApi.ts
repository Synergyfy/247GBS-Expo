import { api, platformApi, type ExpoApiEvent, type PlatformInput, type PlatformItem } from "@/lib/api";

export interface BoothRecord extends Record<string, unknown> {
  id: string;
  name?: string;
  banner?: string | null;
  logo?: string | null;
  description?: string | null;
  tagline?: string | null;
  location?: string | null;
  category?: string | null;
  contactName?: string | null;
  publicEmail?: string | null;
  email?: string | null;
  phoneDisplay?: string | null;
  website?: string | null;
  owner?: { name?: string; email?: string };
}

export interface ProductRecord extends Record<string, unknown> {
  id: string;
  name?: string;
  description?: string | null;
  price?: string | number | null;
  image?: string | null;
  boothId?: string | null;
  status?: string | null;
}

export interface TicketRecord extends Record<string, unknown> {
  id: string;
  eventId?: string | null;
  event?: Partial<ExpoApiEvent> | null;
  tier?: { name?: string; type?: string } | null;
  type?: string | null;
  price?: string | number | null;
  scanned?: boolean;
  createdAt?: string | null;
  status?: string | null;
  code?: string | null;
}

const RESERVED_KEYS = new Set(["id", "kind", "key", "ownerId", "status", "createdAt", "updatedAt"]);

export function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["items", "booths", "products", "tickets", "orders", "data"]) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  return [];
}

export function recordText(
  record: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = "",
): string {
  if (!record) return fallback;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return fallback;
}

export function recordNumber(
  record: Record<string, unknown> | null | undefined,
  keys: string[],
  fallback = 0,
): number {
  if (!record) return fallback;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
      const parsed = Number(value.replace(/[^0-9.-]/g, ""));
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

export function recordData(item: PlatformItem, patch: Record<string, unknown> = {}): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(item)) {
    if (!RESERVED_KEYS.has(key)) data[key] = value;
  }
  return { ...data, ...patch };
}

export function platformInput(item: PlatformItem, patch: Record<string, unknown> = {}): PlatformInput {
  return { data: recordData(item, patch) };
}

export function formatDate(value: unknown, fallback = "Date TBC"): string {
  if (typeof value !== "string" && typeof value !== "number") return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(value: unknown, fallback = "Date TBC"): string {
  if (typeof value !== "string" && typeof value !== "number") return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatCurrency(value: unknown): string {
  const amount = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(amount)) return "£0.00";
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(amount);
}

export function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "—"
  );
}

export function isEventLive(event: ExpoApiEvent): boolean {
  if (typeof event.status === "string" && event.status.toLowerCase() === "live") return true;
  const now = Date.now();
  const start = new Date(event.startDate).getTime();
  const end = new Date(event.endDate).getTime();
  return Number.isFinite(start) && Number.isFinite(end) && now >= start && now <= end;
}

export function eventTimeRange(event: ExpoApiEvent): string {
  const start = formatDateTime(event.startDate, "Start TBC");
  const end = new Date(event.endDate);
  if (Number.isNaN(end.getTime())) return start;
  return `${start} – ${end.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

export function productImage(product: ProductRecord): string {
  const image = product.image;
  if (typeof image === "string" && image.trim()) return image;
  return "/ideal.png";
}

export function boothImage(booth: BoothRecord): string {
  const banner = booth.banner || booth.logo;
  if (typeof banner === "string" && banner.trim()) return banner;
  return "/hero.webp";
}

export const customerApi = {
  booths: () => api.get<BoothRecord[] | { booths: BoothRecord[] }>("/business/booths", { auth: false }),
  booth: (id: string) => api.get<BoothRecord>(`/business/booth/${encodeURIComponent(id)}`, { auth: false }),
  products: () => api.get<ProductRecord[] | { products: ProductRecord[] }>("/product", { auth: false }),
  platform: {
    update: (kind: string, id: string, item: PlatformItem, patch: Record<string, unknown>) =>
      platformApi.update(kind, id, platformInput(item, patch)),
    remove: (kind: string, id: string) => platformApi.remove(kind, id),
  },
};
