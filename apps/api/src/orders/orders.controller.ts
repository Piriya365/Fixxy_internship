import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post } from "@nestjs/common";
import type { Order } from "@fixxy/shared";
import type { AuthUser } from "../auth/auth.types.js";
import { AdminOnly, CurrentUser } from "../auth/decorators.js";
import { idParam } from "../common/id-param.pipe.js";
import { CreateOrderDto } from "./dto/create-order.dto.js";
import { UpdateOrderStatusDto } from "./dto/update-order-status.dto.js";
import { OrdersService } from "./orders.service.js";

@Controller("orders")
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Order[]> {
    return this.orders.list(user);
  }

  @Get(":id")
  get(@CurrentUser() user: AuthUser, @Param("id", idParam()) id: string): Promise<Order> {
    return this.orders.get(user, id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto): Promise<Order> {
    return this.orders.create(user, dto);
  }

  @AdminOnly()
  @Patch(":id/status")
  updateStatus(@Param("id", idParam()) id: string, @Body() dto: UpdateOrderStatusDto): Promise<Order> {
    return this.orders.updateStatus(id, dto);
  }
}
