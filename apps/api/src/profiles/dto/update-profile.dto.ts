import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export const PHONE_PATTERN = /^[0-9+\-\s()]{6,20}$/;

export class UpdateProfileDto {
  /** `null` or empty string clears the value. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fullName?: string | null;

  @IsOptional()
  @IsString()
  @Matches(PHONE_PATTERN, { message: "phone must be 6-20 characters: digits, +, -, spaces or parentheses" })
  phone?: string | null;
}
