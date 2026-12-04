import { Body, Controller, Delete, Get, HttpCode, HttpStatus, NotFoundException, Param, Patch, Post, Put, Query, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import type { Product } from "@fixxy/shared";
import { SkipThrottle } from "@nestjs/throttler";
import { AdminOnly, Public } from "../auth/decorators.js";
import { idParam } from "../common/id-param.pipe.js";
import { ListProductsQueryDto } from "./dto/list-products-query.dto.js";
import { ProductInputDto, ProductUpdateDto } from "./dto/product-input.dto.js";
import { StockAdjustDto } from "./dto/stock-adjust.dto.js";
import { ProductsService } from "./products.service.js";
import { imageVersion, parseDataImage, publicOrigin, withServedImage } from "./product-image.js";

const originOf = (req: Request): string => publicOrigin(req.headers, req.get("host") ?? "localhost");

@Controller("products")
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @SkipThrottle() // the Next server fetches the catalogue from one IP; limit these in nginx
  @Get()
  async list(@Query() query: ListProductsQueryDto, @Req() req: Request): Promise<Product[]> {
    const origin = originOf(req);
    return (await this.products.list(query)).map((p) => withServedImage(p, origin));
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
  async get(@Param("id", idParam()) id: string, @Req() req: Request): Promise<Product> {
    return withServedImage(await this.products.get(id), originOf(req));
  }

  /**
   * The bytes of a product's inline (base64) photo. Responses link here instead of embedding the data:
   * see product-image.ts. With the matching `?v=` the response never changes, so it is cached for a year.
   */
  @Public()
  @SkipThrottle()
  @Get(":id/image")
  async image(@Param("id", idParam()) id: string, @Query("v") v: string | undefined, @Res() res: Response): Promise<void> {
    const { imageUrl } = await this.products.getStored(id);
    const image = imageUrl.startsWith("data:") ? parseDataImage(imageUrl) : null;
    if (!image) throw new NotFoundException("Product has no stored image");
    const current = v === imageVersion(imageUrl);
    res
      .status(200)
      .type(image.mime)
      .set({
        "Cache-Control": current ? "public, max-age=31536000, immutable" : "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      })
      .send(image.bytes);
  }

  @AdminOnly()
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: ProductInputDto, @Req() req: Request): Promise<Product> {
    return withServedImage(await this.products.create(dto), originOf(req));
  }

  @AdminOnly()
  @Put(":id")
  async update(@Param("id", idParam()) id: string, @Body() dto: ProductUpdateDto, @Req() req: Request): Promise<Product> {
    return withServedImage(await this.products.update(id, dto), originOf(req));
  }

  @AdminOnly()
  @Patch(":id/stock")
  async adjustStock(@Param("id", idParam()) id: string, @Body() dto: StockAdjustDto, @Req() req: Request): Promise<Product> {
    return withServedImage(await this.products.adjustStock(id, dto), originOf(req));
  }

  @AdminOnly()
  @Delete(":id")
  remove(@Param("id", idParam()) id: string): Promise<{ id: string }> {
    return this.products.remove(id);
  }
}
