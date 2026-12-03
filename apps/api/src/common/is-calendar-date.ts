import { registerDecorator, type ValidationOptions } from "class-validator";
import { isValidDateString } from "./time.js";

/** Validates a real calendar date written as YYYY-MM-DD (so 2026-02-30 is rejected). */
export function IsCalendarDate(options?: ValidationOptions): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: "isCalendarDate",
      target: target.constructor,
      propertyName: String(propertyKey),
      options: { message: `${String(propertyKey)} must be a valid date in YYYY-MM-DD format`, ...options },
      validator: {
        validate: (value: unknown) => typeof value === "string" && isValidDateString(value),
      },
    });
  };
}
