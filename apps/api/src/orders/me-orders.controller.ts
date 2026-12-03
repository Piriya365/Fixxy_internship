import { Controller, Get } from "@nestjs/common";
import type { Order } from "@fixxy/shared";
import type { AuthUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators.js";
import { OrdersService } from "./orders.service.js";

/** The caller's own orders, even for admins (GET /orders is the admin-wide list). */
@Controller("me/orders")
export class MeOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Order[]> {
    return this.orders.listMine(user);
  }
}
