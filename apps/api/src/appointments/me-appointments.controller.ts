import { Controller, Get } from "@nestjs/common";
import type { Appointment } from "@fixxy/shared";
import type { AuthUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators.js";
import { AppointmentsService } from "./appointments.service.js";

/** The caller's own bookings, even for admins (GET /appointments is the admin-wide list). */
@Controller("me/appointments")
export class MeAppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Appointment[]> {
    return this.appointments.listMine(user);
  }
}
