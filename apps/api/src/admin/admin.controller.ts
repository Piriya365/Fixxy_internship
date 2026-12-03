import { Controller, Get } from "@nestjs/common";
import type { AdminStats } from "@fixxy/shared";
import { AdminOnly } from "../auth/decorators.js";
import { StatsService } from "./stats.service.js";

@AdminOnly()
@Controller("admin")
export class AdminController {
  constructor(private readonly stats: StatsService) {}

  @Get("stats")
  getStats(): Promise<AdminStats> {
    return this.stats.get();
  }
}
