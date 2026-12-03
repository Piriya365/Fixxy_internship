import { Transform, type TransformFnParams } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { PRODUCT_CATEGORIES, type ProductCategory } from "@fixxy/shared";

export const MAX_PRICE = 9_999_999;
export const MAX_STOCK = 1_000_000;

/**
 * Site-relative path ("/image/x.png", no query string, fragment or backslash) or an http(s) URL.
 * No data: URIs (the old app stored base64 images).
 */
export const IMAGE_URL_PATTERN = /^(\/(?!\/)[^\s?#\\]*|https?:\/\/\S+)$/;

const trim = ({ value }: TransformFnParams): unknown => (typeof value === "string" ? value.trim() : value);

/** PUT /products/:id body: everything except stock (stock changes only via PATCH /products/:id/stock). */
export class ProductUpdateDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  brand!: string;

  @IsIn(PRODUCT_CATEGORIES)
  category!: ProductCategory;

  @IsInt()
  @Min(1)
  @Max(MAX_PRICE)
  price!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PRICE)
  originalPrice?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(IMAGE_URL_PATTERN, { message: "imageUrl must be a site path starting with / or an http(s) URL" })
  imageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isSale?: boolean;

}

/** POST /products body: a product plus its opening stock. */
export class ProductInputDto extends ProductUpdateDto {
  @IsInt()
  @Min(0)
  @Max(MAX_STOCK)
  stock!: number;
}
