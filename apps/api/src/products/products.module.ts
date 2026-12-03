import { Module } from "@nestjs/common";
import { ProductsController } from "./products.controller.js";
import { ProductsRepository } from "./products.repository.js";
import { ProductsService } from "./products.service.js";

@Module({
  controllers: [ProductsController],
  providers: [ProductsRepository, ProductsService],
  exports: [ProductsRepository], // OrdersModule decrements/restores stock inside its transactions
})
export class ProductsModule {}
