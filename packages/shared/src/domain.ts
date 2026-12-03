// Types and business rules shared by apps/api (NestJS) and apps/web (Next.js).
// The HTTP contract that uses these types is described in docs/API.md.

import type { ServiceSlug } from "./services.js";

export type Role = "customer" | "admin";

export interface Profile {
  id: string; // Firebase Auth uid
  email: string;
  fullName: string | null;
  phone: string | null;
  role: Role;
  createdAt: string; // ISO 8601
}

export const PRODUCT_CATEGORIES = ["parts", "oil-fluids", "tires-wheels", "electrical", "accessories"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number; // whole baht
  originalPrice: number | null; // set when on sale
  imageUrl: string;
  description: string;
  isSale: boolean;
  stock: number;
  createdAt: string;
  updatedAt: string;
}

export const PRODUCT_SORTS = ["newest", "price_asc", "price_desc", "name"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export interface ProductInput {
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  originalPrice?: number | null;
  imageUrl?: string;
  description?: string;
  isSale?: boolean;
  stock: number; // initial stock; only used on create
}

/** PUT /products/:id body. Stock is not editable here (it would overwrite live stock); use StockAdjustInput. */
export type ProductUpdateInput = Omit<ProductInput, "stock">;

/** PATCH /products/:id/stock body: stock = stock + delta, never below 0. */
export interface StockAdjustInput {
  delta: number;
  note?: string;
}

export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Allowed admin status changes. Cancelling restores stock, so it is only allowed before the goods ship. */
export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  pending: ["confirmed", "processing", "cancelled"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["completed"],
  completed: [],
  cancelled: [],
};

export const PAYMENT_METHODS = ["cod", "promptpay", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface StatusEvent<S extends string> {
  status: S;
  at: string; // ISO 8601
  note: string | null;
}

export interface OrderItem {
  productId: string;
  name: string;
  brand: string;
  imageUrl: string;
  price: number; // price at time of order
  quantity: number;
}

export interface Order {
  id: string;
  code: string; // human friendly, e.g. "FX-24A7K9"
  userId: string;
  customerEmail: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
  timeline: StatusEvent<OrderStatus>[]; // oldest first
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderInput {
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
  items: { productId: string; quantity: number }[];
  /** The total the customer saw. If it differs from the server's total the API returns 409 and creates nothing. */
  expectedTotal?: number;
}

export const APPOINTMENT_STATUSES = ["pending", "confirmed", "in_progress", "completed", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_TRANSITIONS: Readonly<Record<AppointmentStatus, readonly AppointmentStatus[]>> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [],
  cancelled: [],
};

export interface Appointment {
  id: string;
  code: string; // e.g. "BK-7Q2M4D"
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceSlug: ServiceSlug;
  vehicle: string; // free text, e.g. "Mazda RX-7 1998"
  date: string; // YYYY-MM-DD (shop local date, Asia/Bangkok)
  timeSlot: string; // "HH:MM", one of TIME_SLOTS
  message: string;
  status: AppointmentStatus;
  timeline: StatusEvent<AppointmentStatus>[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateAppointmentInput {
  customerName: string;
  customerPhone: string;
  serviceSlug: ServiceSlug;
  vehicle: string;
  date: string;
  timeSlot: string;
  message?: string;
}

export interface SlotAvailability {
  time: string; // "HH:MM"
  remaining: number; // 0..BAYS_PER_SLOT
  available: boolean; // remaining > 0 and not in the past
}

export interface DayAvailability {
  date: string;
  closed: boolean; // true on Sundays
  slots: SlotAvailability[];
}

export interface AdminStats {
  revenueTotal: number; // sum of non-cancelled orders
  ordersTotal: number;
  ordersPending: number;
  appointmentsToday: number;
  appointmentsPending: number;
  customersTotal: number;
  lowStockProducts: { id: string; name: string; stock: number }[]; // stock <= LOW_STOCK_THRESHOLD
  revenueByDay: { date: string; revenue: number; orders: number }[]; // last 14 days, oldest first, zero-filled
  todaySchedule: Appointment[]; // today's non-cancelled appointments, by timeSlot
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
}

// ---- Business rules (single source of truth for API and UI) ----

export const FREE_SHIPPING_THRESHOLD = 1500;
export const SHIPPING_FEE = 50;
export const MAX_ITEMS_PER_ORDER = 50;
export const MAX_QUANTITY_PER_ITEM = 100;
export const LOW_STOCK_THRESHOLD = 5;
/** Orders whose subtotal exceeds this are rejected with 400. */
export const MAX_ORDER_SUBTOTAL = 1_000_000;
/** Per-customer caps against hoarding stock and bays. Exceeding them returns 409 with a clear message. */
export const MAX_OPEN_ORDERS_PER_USER = 5; // orders in pending status
export const MAX_ACTIVE_APPOINTMENTS_PER_USER = 3; // pending or confirmed, any date
export const MAX_APPOINTMENTS_PER_USER_PER_DAY = 1; // non-cancelled, same date

export function shippingFeeFor(subtotal: number): number {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

/** Workshop opens 09:00–18:00, lunch at 12:00, closed Sundays. Each slot has this many service bays. */
export const TIME_SLOTS = ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"] as const;
export const BAYS_PER_SLOT = 2;
export const BOOKING_WINDOW_DAYS = 30;
export const SHOP_TIMEZONE = "Asia/Bangkok";

/** Customers may cancel their own appointment only while it is in one of these states. */
export const CUSTOMER_CANCELLABLE: readonly AppointmentStatus[] = ["pending", "confirmed"];
