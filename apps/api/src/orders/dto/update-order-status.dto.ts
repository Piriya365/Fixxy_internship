import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { ORDER_STATUSES, type OrderStatus } from "@fixxy/shared";

export class UpdateOrderStatusDto {
  @IsIn(ORDER_STATUSES)
  status!: OrderStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
