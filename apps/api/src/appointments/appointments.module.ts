import { Module } from "@nestjs/common";
import { AppointmentsController } from "./appointments.controller.js";
import { MeAppointmentsController } from "./me-appointments.controller.js";
import { AppointmentsRepository } from "./appointments.repository.js";
import { AppointmentsService } from "./appointments.service.js";

@Module({
  controllers: [AppointmentsController, MeAppointmentsController],
  providers: [AppointmentsRepository, AppointmentsService],
  exports: [AppointmentsRepository], // AdminModule reads schedule/counters for /admin/stats
})
export class AppointmentsModule {}
