"use client";

import type { ReactNode } from "react";

export function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export function recordText(value: unknown, keys: string[], fallback = ""): string {
  const record = asRecord(value);
  for (const key of keys) {
    const item = record[key];
    if (typeof item === "string" && item.trim()) return item;
    if (typeof item === "number") return String(item);
  }
  return fallback;
}

export function recordNumber(value: unknown, keys: string[], fallback = 0): number {
  const record = asRecord(value);
  for (const key of keys) {
    const item = record[key];
    if (typeof item === "number" && Number.isFinite(item)) return item;
    if (typeof item === "string" && item.trim()) {
      const parsed = Number(item.replace(/[^0-9.-]/g, ""));
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

export function recordBool(value: unknown, keys: string[], fallback = false): boolean {
  const record = asRecord(value);
  for (const key of keys) {
    const item = record[key];
    if (typeof item === "boolean") return item;
    if (typeof item === "string") {
      if (["true", "active", "yes", "1"].includes(item.toLowerCase())) return true;
      if (["false", "inactive", "no", "0"].includes(item.toLowerCase())) return false;
    }
  }
  return fallback;
}

export function currency(value: unknown, fallback = "£0.00"): string {
  if (typeof value === "string" && value.trim()) return value;
  const amount = recordNumber(value, ["value", "amount", "price", "total"], Number.NaN);
  if (!Number.isFinite(amount)) return fallback;
  return `£${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface ResourceStateProps {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyText?: string;
  children: ReactNode;
}

export default function ResourceState({
  loading = false,
  error = null,
  empty = false,
  emptyText = "Nothing recorded yet.",
  children,
}: ResourceStateProps) {
  if (loading) {
    return <div className="p-8 text-center text-xs font-medium text-slate-500">Loading...</div>;
  }
  if (error) {
    return <div className="p-8 text-center text-xs font-medium text-red-600">{error}</div>;
  }
  if (empty) {
    return <div className="p-8 text-center text-xs font-medium text-slate-500">{emptyText}</div>;
  }
  return <>{children}</>;
}
