import { getStoredToken } from "./auth";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiRequestOptions = RequestInit & {
  auth?: boolean;
};

function unwrap<T>(payload: unknown): T {
  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    "data" in payload &&
    (payload as { success: boolean }).success
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { auth = true, headers: initialHeaders, ...fetchOptions } = options;
  const headers = new Headers(initialHeaders);
  const token = getStoredToken();

  if (auth && token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (fetchOptions.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...fetchOptions,
    headers,
    cache: "no-store",
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === "object"
        ? (payload as { message?: string; error?: string }).message ||
          (payload as { error?: string }).error ||
          `Request failed (${response.status})`
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return unwrap<T>(payload);
}

export const api = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, {
      ...options,
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, {
      ...options,
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  delete: <T>(path: string, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: "DELETE" }),
};

export interface PlatformItem {
  id: string;
  kind: string;
  key: string | null;
  ownerId: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface PlatformInput {
  key?: string;
  ownerId?: string;
  status?: string;
  data: Record<string, unknown>;
}

export const PUBLIC_PLATFORM_KINDS = [
  "news",
  "ticker",
  "pass_plan",
  "event_type",
  "ticket_template",
  "partnership_tier",
] as const;

export const platformApi = {
  listPublic: <T extends PlatformItem = PlatformItem>(kind: string) =>
    api.get<T[]>(`/platform/public/${kind}`, { auth: false }),
  list: <T extends PlatformItem = PlatformItem>(kind: string, owner?: string) =>
    api.get<T[]>(`/platform/${kind}${owner ? `?owner=${encodeURIComponent(owner)}` : ""}`),
  create: <T extends PlatformItem = PlatformItem>(kind: string, data: PlatformInput) =>
    api.post<T>(`/platform/${kind}`, data),
  update: <T extends PlatformItem = PlatformItem>(kind: string, id: string, data: PlatformInput) =>
    api.patch<T>(`/platform/${kind}/${id}`, data),
  remove: (kind: string, id: string) => api.delete<{ success: boolean }>(`/platform/${kind}/${id}`),
};

export interface ExpoApiEvent {
  id: string;
  name: string;
  description?: string | null;
  startDate: string;
  endDate: string;
  location?: string | null;
  category: string;
  type: string;
  organizer: string;
  fullImage?: string | null;
  videoUrl?: string | null;
  benefits: string[];
  rating?: number | string | null;
  reviews?: number | null;
  status: string;
  price: number | string;
  capacity: number;
  format?: string | null;
  ticketTiers?: Array<{
    id: string;
    name: string;
    price: number | string;
    quantity: number;
    type: string;
  }>;
}

export const eventApi = {
  list: () => api.get<ExpoApiEvent[]>("/event"),
  get: (id: string) => api.get<ExpoApiEvent>(`/event/${id}`),
  myTickets: () => api.get<unknown[]>("/event/my/tickets"),
};

export const adminApi = {
  stats: () => api.get<Record<string, number>>("/admin/dashboard/stats"),
  approvals: () => api.get<PlatformItem[]>("/admin/approvals/pending"),
  approve: (id: string) => api.post(`/admin/approvals/${id}/approve`),
  reject: (id: string) => api.post(`/admin/approvals/${id}/reject`),
  businesses: () => api.get<unknown[]>("/admin/businesses"),
  users: () => api.get<unknown[]>("/admin/users"),
  revenue: () => api.get<Record<string, number>>("/admin/revenue/stats"),
  news: () => api.get<PlatformItem[]>("/admin/news"),
  ticker: () => api.get<PlatformItem[]>("/admin/ticker"),
  configuration: () => api.get<Record<string, unknown>>("/admin/configuration"),
  auditLogs: () => api.get<PlatformItem[]>("/admin/audit-logs"),
  reports: () => api.get<PlatformItem[]>("/admin/reports"),
  disputes: () => api.get<PlatformItem[]>("/admin/disputes"),
  health: () => api.get<Record<string, unknown>>("/admin/health"),
};

export const ordersApi = {
  confirm: (body: {
    eventId: string;
    gateway: string;
    reference: string;
    amount?: number;
    tickets: Array<{ tierId?: string; type?: string; quantity: number; price: number }>;
  }) => api.post<{ orderId: string; ticketIds: string[]; total: number; status: string }>("/orders/confirm", body),
  myOrders: () => api.get<PlatformItem[]>("/orders/my"),
  myTickets: () => api.get<unknown[]>("/orders/tickets"),
};
