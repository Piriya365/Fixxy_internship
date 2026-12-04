import type {
  AdminStats,
  Appointment,
  AppointmentStatus,
  CreateAppointmentInput,
  CreateOrderInput,
  DayAvailability,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  ProductInput,
  ProductUpdateInput,
  StockAdjustInput,
  ProductSort,
  Profile,
} from "@fixxy/shared";
import { API_URL } from "./config";

/** Thrown for every failed API call. `message` is safe to show to a person. */
/** Errors this client writes itself (no message from the server), so the UI can show them in the visitor's language. */
export type ClientErrorCode = "offline" | "unauthorized" | "forbidden" | "notFound" | "server";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly details: string[];
  /** Set when `details` is our own English fallback rather than the server's message. */
  readonly code: ClientErrorCode | undefined;

  constructor(status: number, details: string[], code?: ClientErrorCode) {
    super(details.join(". "));
    this.name = "ApiRequestError";
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

export function isApiError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError;
}

/** Best message for any thrown value, in English. UI code should use useErrorMessage() (lib/error-message.ts). */
export function errorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function errorFromBody(body: unknown, status: number): ApiRequestError {
  if (body && typeof body === "object" && "message" in body) {
    const { message } = body as { message: unknown };
    if (typeof message === "string" && message) return new ApiRequestError(status, [message]);
    if (Array.isArray(message)) {
      const parts = message.filter((m): m is string => typeof m === "string" && m.length > 0);
      if (parts.length) return new ApiRequestError(status, parts);
    }
  }
  if (status === 401) return new ApiRequestError(status, ["Sign in to continue."], "unauthorized");
  if (status === 403) return new ApiRequestError(status, ["You don't have access to this."], "forbidden");
  if (status === 404) return new ApiRequestError(status, ["Not found."], "notFound");
  return new ApiRequestError(status, [`The server returned an error (${status}).`], "server");
}

export type TokenGetter = () => Promise<string | null>;
let getToken: TokenGetter = async () => null;

/** The auth provider registers how to read the Firebase ID token. */
export function configureApiAuth(getter: TokenGetter): void {
  getToken = getter;
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Send the Firebase ID token as a Bearer header. */
  auth?: boolean;
  signal?: AbortSignal;
  /** Server-side only: cache this public GET for N seconds (the API rate-limits by IP, and Next calls come from one IP). */
  revalidate?: number;
}

function buildUrl(path: string, query?: Query): string {
  const url = `${API_URL}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, auth = false, signal, revalidate } = options;
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  if (auth) {
    const token = await getToken();
    if (!token) throw new ApiRequestError(401, ["Sign in to continue."], "unauthorized");
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      ...(revalidate !== undefined ? { next: { revalidate } } : { cache: "no-store" as const }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiRequestError(0, ["Can't reach the FIXXY server. Check your connection and try again."], "offline");
  }

  let payload: unknown = null;
  const text = await res.text().catch(() => "");
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!res.ok) throw errorFromBody(payload, res.status);
  return payload as T;
}

export interface PublicReadOptions {
  signal?: AbortSignal;
  revalidate?: number;
}

export interface ProductQuery {
  q?: string;
  category?: ProductCategory;
  brand?: string;
  sort?: ProductSort;
  sale?: boolean;
}

export const api = {
  health: () => request<{ status: "ok" }>("/health"),

  me: {
    get: () => request<Profile>("/me", { auth: true }),
    /** The caller's own orders and bookings (the admin console uses /orders and /appointments for everyone's). */
    orders: () => request<Order[]>("/me/orders", { auth: true }),
    appointments: () => request<Appointment[]>("/me/appointments", { auth: true }),
    /** `null` clears a field. */
    update: (input: { fullName?: string | null; phone?: string | null }) =>
      request<Profile>("/me", { method: "PATCH", body: input, auth: true }),
  },

  products: {
    list: (query: ProductQuery = {}, opts: PublicReadOptions = {}) =>
      request<Product[]>("/products", { query: { ...query, sale: query.sale || undefined }, ...opts }),
    brands: (opts: PublicReadOptions = {}) => request<string[]>("/products/brands", opts),
    get: (id: string, opts: PublicReadOptions = {}) => request<Product>(`/products/${encodeURIComponent(id)}`, opts),
    create: (input: ProductInput) => request<Product>("/products", { method: "POST", body: input, auth: true }),
    /** Replaces everything except stock. */
    update: (id: string, input: ProductUpdateInput) =>
      request<Product>(`/products/${encodeURIComponent(id)}`, { method: "PUT", body: input, auth: true }),
    /** stock = stock + delta, never below 0 (409 otherwise). */
    adjustStock: (id: string, input: StockAdjustInput) =>
      request<Product>(`/products/${encodeURIComponent(id)}/stock`, {
        method: "PATCH",
        body: { delta: input.delta, ...(input.note ? { note: input.note } : {}) },
        auth: true,
      }),
    remove: (id: string) =>
      request<{ id: string }>(`/products/${encodeURIComponent(id)}`, { method: "DELETE", auth: true }),
  },

  orders: {
    list: () => request<Order[]>("/orders", { auth: true }),
    get: (id: string) => request<Order>(`/orders/${encodeURIComponent(id)}`, { auth: true }),
    create: (input: CreateOrderInput) => request<Order>("/orders", { method: "POST", body: input, auth: true }),
    setStatus: (id: string, status: OrderStatus, note?: string) =>
      request<Order>(`/orders/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        body: { status, ...(note ? { note } : {}) },
        auth: true,
      }),
  },

  appointments: {
    list: () => request<Appointment[]>("/appointments", { auth: true }),
    availability: (date: string, signal?: AbortSignal) =>
      request<DayAvailability>("/appointments/availability", { query: { date }, signal }),
    create: (input: CreateAppointmentInput) =>
      request<Appointment>("/appointments", { method: "POST", body: input, auth: true }),
    setStatus: (id: string, status: AppointmentStatus, note?: string) =>
      request<Appointment>(`/appointments/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        body: { status, ...(note ? { note } : {}) },
        auth: true,
      }),
    cancel: (id: string) =>
      request<Appointment>(`/appointments/${encodeURIComponent(id)}/cancel`, { method: "PATCH", auth: true }),
  },

  admin: {
    stats: () => request<AdminStats>("/admin/stats", { auth: true }),
  },
};
