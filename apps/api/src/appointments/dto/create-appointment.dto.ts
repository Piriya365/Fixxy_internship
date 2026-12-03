import { Transform, type TransformFnParams } from "class-transformer";
import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from "class-validator";
import { SERVICE_SLUGS, TIME_SLOTS, type ServiceSlug } from "@fixxy/shared";
import { IsCalendarDate } from "../../common/is-calendar-date.js";
import { PHONE_PATTERN } from "../../profiles/dto/update-profile.dto.js";

const trim = ({ value }: TransformFnParams): unknown => (typeof value === "string" ? value.trim() : value);

export class CreateAppointmentDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  customerName!: string;

  @Transform(trim)
  @IsString()
  @Matches(PHONE_PATTERN, { message: "customerPhone must be 6-20 characters: digits, +, -, spaces or parentheses" })
  customerPhone!: string;

  @IsIn(SERVICE_SLUGS)
  serviceSlug!: ServiceSlug;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  vehicle!: string;

  @IsCalendarDate()
  date!: string;

  @IsIn(TIME_SLOTS)
  timeSlot!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}
