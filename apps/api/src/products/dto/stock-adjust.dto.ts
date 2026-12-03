import { IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, NotEquals } from "class-validator";

export const MAX_STOCK_DELTA = 10_000;

export class StockAdjustDto {
  /** Signed change applied atomically: stock = stock + delta. Must be a non-zero integer within +-10000. */
  @IsInt()
  @Min(-MAX_STOCK_DELTA)
  @Max(MAX_STOCK_DELTA)
  @NotEquals(0, { message: "delta must not be 0" })
  delta!: number;

  /** Free-text reason (e.g. "recount"). Validated but not stored: there is no stock ledger table. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note?: string;
}
