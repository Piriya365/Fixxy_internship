import { describe, expect, it } from "vitest";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, SERVICES, SERVICE_SLUGS, isServiceSlug, shippingFeeFor } from "./index.js";

describe("shippingFeeFor", () => {
  it("charges the fee below the threshold and is free at or above it", () => {
    expect(shippingFeeFor(FREE_SHIPPING_THRESHOLD - 1)).toBe(SHIPPING_FEE);
    expect(shippingFeeFor(FREE_SHIPPING_THRESHOLD)).toBe(0);
  });
});

describe("services catalog", () => {
  it("has one entry per slug, in slug order", () => {
    expect(SERVICES.map((s) => s.slug)).toEqual([...SERVICE_SLUGS]);
  });
  it("recognises only known slugs", () => {
    expect(isServiceSlug("brake")).toBe(true);
    expect(isServiceSlug("teleport")).toBe(false);
    expect(isServiceSlug(42)).toBe(false);
  });
});
