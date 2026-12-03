import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "@fixxy/shared";

export class UpdateAppointmentStatusDto {
  @IsIn(APPOINTMENT_STATUSES)
  status!: AppointmentStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
