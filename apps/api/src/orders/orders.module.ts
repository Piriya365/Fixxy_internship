import { Module } from "@nestjs/common";
import { ProductsModule } from "../products/products.module.js";
import { MeOrdersController } from "./me-orders.controller.js";
import { OrdersController } from "./orders.controller.js";
import { OrdersRepository } from "./orders.repository.js";
import { OrdersService } from "./orders.service.js";

@Module({
  imports: [ProductsModule],
  controllers: [OrdersController, MeOrdersController],
  providers: [OrdersRepository, OrdersService],
  exports: [OrdersRepository], // AdminModule reads aggregates for /admin/stats
})
export class OrdersModule {}
