import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  MAX_OPEN_ORDERS_PER_USER,
  MAX_ORDER_SUBTOTAL,
  MAX_QUANTITY_PER_ITEM,
  ORDER_TRANSITIONS,
  shippingFeeFor,
  type Order,
  type OrderStatus,
  type StatusEvent,
} from "@fixxy/shared";
import type { AuthUser } from "../auth/auth.types.js";
import { CLOCK, type Clock } from "../common/clock.js";
import { toTimestamp, type DocumentData } from "../firebase/firestore.js";
import { stockOf, toProduct } from "../products/product.mapper.js";
import { ProductsRepository } from "../products/products.repository.js";
import type { CreateOrderDto } from "./dto/create-order.dto.js";
import type { UpdateOrderStatusDto } from "./dto/update-order-status.dto.js";
import { statusOf, toOrder, toTimeline } from "./order.mapper.js";
import { OrdersRepository } from "./orders.repository.js";

const newestFirst = (a: Order, b: Order): number =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.id < b.id ? 1 : -1;

@Injectable()
export class OrdersService {
  constructor(
    private readonly orders: OrdersRepository,
    private readonly products: ProductsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private async listFor(userId?: string): Promise<Order[]> {
    return (await this.orders.list(userId)).map(toOrder).sort(newestFirst);
  }

  /** GET /me/orders: always only the caller's, whatever their role. */
  listMine(user: AuthUser): Promise<Order[]> {
    return this.listFor(user.id);
  }

  list(user: AuthUser): Promise<Order[]> {
    return this.listFor(user.role === "admin" ? undefined : user.id);
  }

  async get(user: AuthUser, id: string): Promise<Order> {
    const found = await this.orders.findById(id);
    const order = found ? toOrder(found) : undefined;
    // Same 404 for "missing" and "someone else's" so ids can't be probed.
    if (!order || (user.role !== "admin" && order.userId !== user.id)) throw new NotFoundException("Order not found");
    return order;
  }

  /**
   * One Firestore transaction: per-user cap check, price lookup, stock check and decrement, order + code write.
   * Product docs are read inside the transaction, so a concurrent checkout of the last unit makes one of the two
   * retry and then fail with 409. Any exception (stock, price change, caps) aborts the whole transaction: nothing is
   * decremented or persisted. Lines are merged by EXACT product id (Firestore ids are case-sensitive).
   */
  async create(user: AuthUser, dto: CreateOrderDto): Promise<Order> {
    const wanted = new Map<string, number>();
    for (const item of dto.items) wanted.set(item.productId, (wanted.get(item.productId) ?? 0) + item.quantity);
    for (const [productId, quantity] of wanted) {
      if (quantity > MAX_QUANTITY_PER_ITEM) {
        throw new BadRequestException(`Quantity for product ${productId} exceeds ${MAX_QUANTITY_PER_ITEM}`);
      }
    }
    const lines = [...wanted.entries()]; // first-occurrence order = the customer's order
    const nowDate = this.clock.now();
    const now = nowDate.toISOString();
    const ts = toTimestamp(nowDate);

    const created = await this.orders.transaction(async (tx) => {
      // ---- reads ----
      const touchLock = await this.orders.lockUser(tx, user.id);
      if ((await this.orders.countPendingForUser(tx, user.id)) >= MAX_OPEN_ORDERS_PER_USER) {
        throw new ConflictException(
          `You already have ${MAX_OPEN_ORDERS_PER_USER} pending orders. Wait for them to be processed before placing another.`,
        );
      }
      const docs = await this.products.readMany(tx, lines.map(([id]) => id));
      const { code, reservation } = await this.orders.allocateCode(tx);

      // ---- decisions (still no writes) ----
      let subtotal = 0;
      const items: DocumentData[] = [];
      const newStock: { id: string; stock: number }[] = [];
      lines.forEach(([productId, quantity], index) => {
        const doc = docs[index];
        if (!doc) throw new BadRequestException(`Product ${productId} not found`);
        const product = toProduct(doc);
        if (product.price <= 0) throw new BadRequestException(`Product "${product.name}" is not available for purchase`);
        const available = stockOf(doc.data);
        if (available < quantity) {
          throw new ConflictException(`Insufficient stock for "${product.name}" (requested ${quantity}, available ${available})`);
        }
        subtotal += product.price * quantity;
        newStock.push({ id: productId, stock: available - quantity });
        // `id` mirrors `productId` so the legacy admin screens still read the items.
        items.push({ id: productId, productId, name: product.name, brand: product.brand, imageUrl: product.imageUrl, price: product.price, quantity });
      });
      if (subtotal > MAX_ORDER_SUBTOTAL) {
        throw new BadRequestException(`Order subtotal exceeds the maximum of ${MAX_ORDER_SUBTOTAL} baht`);
      }
      const shippingFee = shippingFeeFor(subtotal);
      const total = subtotal + shippingFee;
      if (dto.expectedTotal !== undefined && dto.expectedTotal !== total) {
        throw new ConflictException("Prices changed since you added these items. Please review your cart.");
      }

      // ---- writes ----
      const ref = this.orders.newRef();
      const data: DocumentData = {
        userId: user.id,
        customerEmail: user.email,
        shippingName: dto.shippingName,
        shippingPhone: dto.shippingPhone,
        shippingAddress: dto.shippingAddress,
        paymentMethod: dto.paymentMethod,
        items,
        subtotal,
        shippingFee,
        total,
        status: "pending",
        timeline: [{ status: "pending", at: now, note: null }],
        code,
        stockReserved: true, // only orders that took stock may give it back on cancel (legacy orders never did)
        createdAt: ts,
        updatedAt: ts,
      };
      for (const { id, stock } of newStock) this.products.setStock(tx, id, stock, ts);
      this.orders.create(tx, ref, data);
      this.orders.reserveCode(tx, reservation, ref.id);
      touchLock();
      return { id: ref.id, data };
    });
    return toOrder(created);
  }

  /**
   * Admin status change, limited to ORDER_TRANSITIONS (cancelling is only possible before shipping; cancelled is
   * terminal). Everything happens in one transaction on the order doc, so two concurrent cancels serialise: the
   * second one sees `cancelled` and gets 409, and stock is returned exactly once. Stock is only returned for
   * orders that reserved it (`stockReserved`), never for legacy orders.
   */
  async updateStatus(id: string, dto: UpdateOrderStatusDto): Promise<Order> {
    const nowDate = this.clock.now();
    const ts = toTimestamp(nowDate);
    const updated = await this.orders.transaction(async (tx) => {
      const current = await this.orders.getInTx(tx, id);
      if (!current) throw new NotFoundException("Order not found");
      const from = statusOf(current.data);
      if (!ORDER_TRANSITIONS[from].includes(dto.status)) {
        throw new ConflictException(`Order cannot change from ${from} to ${dto.status}`);
      }

      const restore: { id: string; stock: number }[] = [];
      if (dto.status === "cancelled" && current.data["stockReserved"] === true) {
        const order = toOrder(current);
        const ids = [...new Set(order.items.map((i) => i.productId))];
        const docs = await this.products.readMany(tx, ids);
        ids.forEach((productId, index) => {
          const doc = docs[index];
          if (!doc) return; // product deleted meanwhile: nothing to restore into
          const qty = order.items.filter((i) => i.productId === productId).reduce((s, i) => s + i.quantity, 0);
          restore.push({ id: productId, stock: stockOf(doc.data) + qty });
        });
      }

      const createdAt = toOrder(current).createdAt;
      const event: StatusEvent<OrderStatus> = { status: dto.status, at: nowDate.toISOString(), note: dto.note ?? null };
      const timeline = [...toTimeline(current.data["timeline"], from, createdAt), event];
      for (const r of restore) this.products.setStock(tx, r.id, r.stock, ts);
      const patch: DocumentData = { status: dto.status, timeline, updatedAt: ts };
      if (dto.status === "cancelled" && current.data["stockReserved"] === true) patch["stockReserved"] = false;
      this.orders.update(tx, id, patch);
      return { id, data: { ...current.data, ...patch } };
    });
    return toOrder(updated);
  }
}
