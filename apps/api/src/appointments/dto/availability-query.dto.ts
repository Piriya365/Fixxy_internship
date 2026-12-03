import { IsCalendarDate } from "../../common/is-calendar-date.js";

export class AvailabilityQueryDto {
  @IsCalendarDate()
  date!: string;
}
