import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Profile } from "@fixxy/shared";
import type { VerifiedToken } from "../auth/token-verifier.js";
import { CLOCK, type Clock } from "../common/clock.js";
import type { RawDoc } from "../firebase/firestore.js";
import type { UpdateProfileDto } from "./dto/update-profile.dto.js";
import { toProfile } from "./profile.mapper.js";
import { ProfilesRepository } from "./profiles.repository.js";

const blankToEmpty = (v: string | null | undefined): string | undefined =>
  v === undefined ? undefined : v === null ? "" : v.trim();

@Injectable()
export class ProfilesService {
  constructor(
    private readonly repo: ProfilesRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Called by AuthGuard on every authenticated request. */
  ensureProfile(token: VerifiedToken): Promise<RawDoc> {
    return this.repo.upsert(token.uid, token.email, token.name, this.clock.now().toISOString());
  }

  async get(id: string): Promise<Profile> {
    const doc = await this.repo.findById(id);
    if (!doc) throw new NotFoundException("Profile not found");
    return toProfile(doc);
  }

  /** `fullName` is stored as `name` (legacy field); null or blank clears the value. */
  async update(id: string, dto: UpdateProfileDto): Promise<Profile> {
    const patch: { name?: string; phone?: string } = {};
    const name = blankToEmpty(dto.fullName);
    const phone = blankToEmpty(dto.phone);
    if (name !== undefined) patch.name = name;
    if (phone !== undefined) patch.phone = phone;
    const doc = Object.keys(patch).length > 0 ? await this.repo.update(id, patch) : await this.repo.findById(id);
    if (!doc) throw new NotFoundException("Profile not found");
    return toProfile(doc);
  }
}
