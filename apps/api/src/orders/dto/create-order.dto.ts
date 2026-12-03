import { Transform, Type, type TransformFnParams } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { MAX_ITEMS_PER_ORDER, MAX_QUANTITY_PER_ITEM, PAYMENT_METHODS, type PaymentMethod } from "@fixxy/shared";
import { ID_PATTERN } from "../../firebase/firestore.js";
import { PHONE_PATTERN } from "../../profiles/dto/update-profile.dto.js";

const trim = ({ value }: TransformFnParams): unknown => (typeof value === "string" ? value.trim() : value);

/** Only an id and a quantity: prices always come from the database, never from the client. */
export class OrderItemDto {
  /** Firestore document id. Case-sensitive: never normalise it. */
  @Matches(ID_PATTERN, { message: "productId must be a valid product id" })
  productId!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_QUANTITY_PER_ITEM)
  quantity!: number;
}

export class CreateOrderDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  shippingName!: string;

  @Transform(trim)
  @IsString()
  @Matches(PHONE_PATTERN, { message: "shippingPhone must be 6-20 characters: digits, +, -, spaces or parentheses" })
  shippingPhone!: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  shippingAddress!: string;

  @IsIn(PAYMENT_METHODS)
  paymentMethod!: PaymentMethod;

  /** Optional guard against price changes: the total the customer saw. A mismatch returns 409 and changes nothing. */
  @IsOptional()
  @IsInt()
  @Min(0)
  expectedTotal?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ITEMS_PER_ORDER)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items!: OrderItemDto[];
}
