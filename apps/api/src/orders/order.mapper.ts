import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type StatusEvent,
} from "@fixxy/shared";
import { codeFromId } from "../common/codes.js";
import { EPOCH_ISO, isRecord, num, str, toIso, type RawDoc } from "../firebase/firestore.js";
import { DEFAULT_IMAGE_URL } from "../products/product.mapper.js";

const isOrderStatus = (v: unknown): v is OrderStatus => (ORDER_STATUSES as readonly unknown[]).includes(v);
const isPayment = (v: unknown): v is PaymentMethod => (PAYMENT_METHODS as readonly unknown[]).includes(v);

/** Legacy items are `{ id, name, brand, price, quantity }`; new ones also carry `productId` and `imageUrl`. */
function toItem(raw: unknown): OrderItem {
  const item = isRecord(raw) ? raw : {};
  const image = [item["imageUrl"], item["image"]].find((v): v is string => typeof v === "string" && v !== "");
  return {
    productId: str(item["productId"]) || str(item["id"]),
    name: str(item["name"]),
    brand: str(item["brand"]),
    imageUrl: image ?? DEFAULT_IMAGE_URL,
    price: num(item["price"], 0),
    quantity: num(item["quantity"], 0),
  };
}

export function toTimeline(raw: unknown, status: OrderStatus, createdAt: string): StatusEvent<OrderStatus>[] {
  const events: StatusEvent<OrderStatus>[] = [];
  if (Array.isArray(raw)) {
    for (const e of raw) {
      if (!isRecord(e) || !isOrderStatus(e["status"])) continue;
      events.push({ status: e["status"], at: toIso(e["at"]) ?? createdAt, note: typeof e["note"] === "string" ? e["note"] : null });
    }
  }
  // Legacy orders have no timeline: synthesise the creation event from the current status.
  return events.length > 0 ? events : [{ status, at: createdAt, note: null }];
}

/** The order's current status as the API understands it (anything unknown reads as "pending"). */
export function statusOf(data: Record<string, unknown>): OrderStatus {
  return isOrderStatus(data["status"]) ? data["status"] : "pending";
}

export function toOrder({ id, data }: RawDoc): Order {
  const status = statusOf(data);
  const createdAt = toIso(data["createdAt"]) ?? EPOCH_ISO;
  const items = Array.isArray(data["items"]) ? data["items"].map(toItem) : [];
  const subtotal = num(data["subtotal"], items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  const shippingFee = num(data["shippingFee"], 0);
  return {
    id,
    code: str(data["code"]) || codeFromId("FX", id),
    userId: str(data["userId"]),
    customerEmail: str(data["customerEmail"]),
    shippingName: str(data["shippingName"]),
    shippingPhone: str(data["shippingPhone"]),
    shippingAddress: str(data["shippingAddress"]),
    paymentMethod: isPayment(data["paymentMethod"]) ? data["paymentMethod"] : "cod",
    items,
    subtotal,
    shippingFee,
    total: num(data["total"], subtotal + shippingFee),
    status,
    timeline: toTimeline(data["timeline"], status, createdAt),
    createdAt,
    updatedAt: toIso(data["updatedAt"]) ?? createdAt,
  };
}
