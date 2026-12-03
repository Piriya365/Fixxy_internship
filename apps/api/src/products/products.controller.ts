import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from "@nestjs/common";
import type { Product } from "@fixxy/shared";
import { SkipThrottle } from "@nestjs/throttler";
import { AdminOnly, Public } from "../auth/decorators.js";
import { idParam } from "../common/id-param.pipe.js";
import { ListProductsQueryDto } from "./dto/list-products-query.dto.js";
import { ProductInputDto, ProductUpdateDto } from "./dto/product-input.dto.js";
import { StockAdjustDto } from "./dto/stock-adjust.dto.js";
import { ProductsService } from "./products.service.js";

@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @SkipThrottle() // the Next server fetches the catalogue from one IP; limit these in nginx
  @Get()
  list(@Query() query: ListProductsQueryDto): Promise<Product[]> {
    return this.products.list(query);
  }

  // Declared before ":id" so "brands" is not parsed as an id.
  @Public()
  @SkipThrottle()
  @Get("brands")
  brands(): Promise<string[]> {
    return this.products.brands();
  }

  @Public()
  @SkipThrottle()
  @Get(":id")
  get(@Param("id", idParam()) id: string): Promise<Product> {
    return this.products.get(id);
  }

  @AdminOnly()
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: ProductInputDto): Promise<Product> {
    return this.products.create(dto);
  }

  @AdminOnly()
  @Put(":id")
  update(@Param("id", idParam()) id: string, @Body() dto: ProductUpdateDto): Promise<Product> {
    return this.products.update(id, dto);
  }

  @AdminOnly()
  @Patch(":id/stock")
  adjustStock(@Param("id", idParam()) id: string, @Body() dto: StockAdjustDto): Promise<Product> {
    return this.products.adjustStock(id, dto);
  }

  @AdminOnly()
  @Delete(":id")
  remove(@Param("id", idParam()) id: string): Promise<{ id: string }> {
    return this.products.remove(id);
  }
}
