import { Transform, type TransformFnParams } from "class-transformer";
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { PRODUCT_CATEGORIES, PRODUCT_SORTS, type ProductCategory, type ProductSort } from "@fixxy/shared";

const toBoolean = ({ value }: TransformFnParams): unknown => {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
};

export class ListProductsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(PRODUCT_CATEGORIES)
  category?: ProductCategory;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  brand?: string;

  @IsOptional()
  @IsIn(PRODUCT_SORTS)
  sort?: ProductSort;

  /** `sale=true` returns only discounted products; `sale=false` is accepted and means "no filter". */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  sale?: boolean;
}
