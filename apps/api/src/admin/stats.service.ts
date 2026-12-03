import { Inject, Injectable } from "@nestjs/common";
import { LOW_STOCK_THRESHOLD, type AdminStats } from "@fixxy/shared";
import { statusOf as appointmentStatus, toAppointment } from "../appointments/appointment.mapper.js";
import { AppointmentsRepository } from "../appointments/appointments.repository.js";
import { CLOCK, type Clock } from "../common/clock.js";
import { addDays, shopNow } from "../common/time.js";
import { toOrder } from "../orders/order.mapper.js";
import { OrdersRepository } from "../orders/orders.repository.js";
import { toProduct } from "../products/product.mapper.js";
import { ProductsRepository } from "../products/products.repository.js";
import { ProfilesRepository } from "../profiles/profiles.repository.js";

const REVENUE_DAYS = 14;

/**
 * Computed in memory from the collections: a repair shop's data is small, and this avoids aggregation queries and
 * composite indexes. Revisit (e.g. maintained counters) if the order history ever reaches tens of thousands.
 */
@Injectable()
export class StatsService {
  constructor(
    private readonly orders: OrdersRepository,
    private readonly products: ProductsRepository,
    private readonly appointments: AppointmentsRepository,
    private readonly profiles: ProfilesRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async get(): Promise<AdminStats> {
    const today = shopNow(this.clock.now()).date;
    const firstDay = addDays(today, -(REVENUE_DAYS - 1));

    const [orderDocs, productDocs, appointmentDocs, customersTotal] = await Promise.all([
      this.orders.list(),
      this.products.listAll(),
      this.appointments.list(),
      this.profiles.countCustomers(),
    ]);

    const orders = orderDocs.map(toOrder);
    const live = orders.filter((o) => o.status !== "cancelled");
    const perDay = new Map<string, { revenue: number; orders: number }>();
    for (const o of live) {
      const day = shopNow(new Date(o.createdAt)).date; // Asia/Bangkok calendar day of creation
      const entry = perDay.get(day) ?? { revenue: 0, orders: 0 };
      entry.revenue += o.total;
      entry.orders += 1;
      perDay.set(day, entry);
    }
    const revenueByDay = Array.from({ length: REVENUE_DAYS }, (_, i) => {
      const date = addDays(firstDay, i);
      return { date, revenue: perDay.get(date)?.revenue ?? 0, orders: perDay.get(date)?.orders ?? 0 };
    });

    const schedule = appointmentDocs
      .map(toAppointment)
      .filter((a) => a.date === today && a.status !== "cancelled")
      .sort((a, b) => (a.timeSlot < b.timeSlot ? -1 : a.timeSlot > b.timeSlot ? 1 : a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));

    const lowStockProducts = productDocs
      .map(toProduct)
      .filter((p) => p.stock <= LOW_STOCK_THRESHOLD)
      .sort((a, b) => a.stock - b.stock || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map((p) => ({ id: p.id, name: p.name, stock: p.stock }));

    return {
      revenueTotal: live.reduce((sum, o) => sum + o.total, 0),
      ordersTotal: orders.length,
      ordersPending: orders.filter((o) => o.status === "pending").length,
      appointmentsToday: schedule.length,
      appointmentsPending: appointmentDocs.filter((d) => appointmentStatus(d.data) === "pending").length,
      customersTotal,
      lowStockProducts,
      revenueByDay,
      todaySchedule: schedule,
    };
  }
}
