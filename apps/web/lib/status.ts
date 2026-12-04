import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TRANSITIONS,
  ORDER_TRANSITIONS,
  ORDER_STATUSES,
  type AppointmentStatus,
  type OrderStatus,
  type PaymentMethod,
  type ProductCategory,
} from "@fixxy/shared";

export type Tone = "amber" | "sky" | "green" | "red" | "steel";

export const ORDER_FLOW: readonly OrderStatus[] = ORDER_STATUSES.filter((s) => s !== "cancelled");
export const APPOINTMENT_FLOW: readonly AppointmentStatus[] = APPOINTMENT_STATUSES.filter((s) => s !== "cancelled");

/** @deprecated Displayed text comes from messages/{en,th}/status.json: `useTranslations("status")` then `t("order.<key>")`. */
export const ORDER_LABEL: Record<OrderStatus, string> = {
  pending: "Received",
  confirmed: "Confirmed",
  processing: "Packing",
  shipped: "Shipped",
  completed: "Delivered",
  cancelled: "Cancelled",
};

/** @deprecated Displayed text comes from messages/{en,th}/status.json: `useTranslations("status")` then `t("appointment.<key>")`. */
export const APPOINTMENT_LABEL: Record<AppointmentStatus, string> = {
  pending: "Requested",
  confirmed: "Confirmed",
  in_progress: "In the bay",
  completed: "Done",
  cancelled: "Cancelled",
};

export const ORDER_TONE: Record<OrderStatus, Tone> = {
  pending: "amber",
  confirmed: "sky",
  processing: "sky",
  shipped: "sky",
  completed: "green",
  cancelled: "red",
};

export const APPOINTMENT_TONE: Record<AppointmentStatus, Tone> = {
  pending: "amber",
  confirmed: "sky",
  in_progress: "sky",
  completed: "green",
  cancelled: "red",
};

/** @deprecated Displayed text comes from messages/{en,th}/status.json: `useTranslations("status")` then `t("payment.<key>")`. */
export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  promptpay: "PromptPay",
  bank_transfer: "Bank transfer",
};

/** @deprecated Displayed text comes from messages/{en,th}/status.json: `useTranslations("status")` then `t("category.<key>")`. */
export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  parts: "Parts",
  "oil-fluids": "Oil & fluids",
  "tires-wheels": "Tires & wheels",
  electrical: "Electrical",
  accessories: "Accessories",
};

/** @deprecated Checkout now shows only the current language's name, from messages/th/status.json (`payment.<method>`). */
export const PAYMENT_LABEL_TH: Record<PaymentMethod, string> = {
  cod: "เก็บเงินปลายทาง",
  promptpay: "พร้อมเพย์",
  bank_transfer: "โอนเงินผ่านธนาคาร",
};

/** Statuses an admin may move an order to from `status` (empty when it is final). */
export function nextOrderStatuses(status: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[status];
}

export function nextAppointmentStatuses(status: AppointmentStatus): readonly AppointmentStatus[] {
  return APPOINTMENT_TRANSITIONS[status];
}
