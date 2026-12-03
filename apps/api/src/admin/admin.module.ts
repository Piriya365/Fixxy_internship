import { Module } from "@nestjs/common";
import { AppointmentsModule } from "../appointments/appointments.module.js";
import { OrdersModule } from "../orders/orders.module.js";
import { ProductsModule } from "../products/products.module.js";
import { ProfilesModule } from "../profiles/profiles.module.js";
import { AdminController } from "./admin.controller.js";
import { StatsService } from "./stats.service.js";

@Module({
  imports: [OrdersModule, ProductsModule, AppointmentsModule, ProfilesModule],
  controllers: [AdminController],
  providers: [StatsService],
})
export class AdminModule {}
