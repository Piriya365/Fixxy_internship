import { Controller, Get } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../auth/decorators.js";

@Controller("health")
export class HealthController {
  @Public()
  @SkipThrottle()
  @Get()
  check(): { status: "ok" } {
    return { status: "ok" };
  }
}
