import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Appointment, DayAvailability } from "@fixxy/shared";
import type { AuthUser } from "../auth/auth.types.js";
import { AdminOnly, CurrentUser, Public } from "../auth/decorators.js";
import { idParam } from "../common/id-param.pipe.js";
import { AppointmentsService } from "./appointments.service.js";
import { AvailabilityQueryDto } from "./dto/availability-query.dto.js";
import { CreateAppointmentDto } from "./dto/create-appointment.dto.js";
import { UpdateAppointmentStatusDto } from "./dto/update-appointment-status.dto.js";

@Controller("appointments")
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Appointment[]> {
    return this.appointments.list(user);
  }

  // Declared before ":id" routes so "availability" is never read as an id.
  @Public()
  @SkipThrottle()
  @Get("availability")
  availability(@Query() query: AvailabilityQueryDto): Promise<DayAvailability> {
    return this.appointments.availability(query.date);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAppointmentDto): Promise<Appointment> {
    return this.appointments.create(user, dto);
  }

  @AdminOnly()
  @Patch(":id/status")
  updateStatus(@Param("id", idParam()) id: string, @Body() dto: UpdateAppointmentStatusDto): Promise<Appointment> {
    return this.appointments.updateStatus(id, dto);
  }

  @Patch(":id/cancel")
  cancel(@CurrentUser() user: AuthUser, @Param("id", idParam()) id: string): Promise<Appointment> {
    return this.appointments.cancelOwn(user, id);
  }
}
