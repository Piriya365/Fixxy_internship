import { Body, Controller, Get, Patch } from "@nestjs/common";
import type { Profile } from "@fixxy/shared";
import type { AuthUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators.js";
import { UpdateProfileDto } from "./dto/update-profile.dto.js";
import { ProfilesService } from "./profiles.service.js";

@Controller("me")
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get()
  get(@CurrentUser() user: AuthUser): Promise<Profile> {
    return this.profiles.get(user.id);
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto): Promise<Profile> {
    return this.profiles.update(user.id, dto);
  }
}
