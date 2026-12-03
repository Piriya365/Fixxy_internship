import { describe, expect, it } from "vitest";
import { isDataImage, isValidImageRef, isValidPhone } from "./validation";

describe("isValidPhone", () => {
  it("matches the API pattern", () => {
    expect(isValidPhone("0812345678")).toBe(true);
    expect(isValidPhone("+66 81-234 (5678)")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
    expect(isValidPhone("abc12345")).toBe(false);
    expect(isValidPhone("1".repeat(21))).toBe(false);
  });
});

describe("isValidImageRef", () => {
  it("accepts local paths and http(s) URLs", () => {
    expect(isValidImageRef("/image/product_1_1.png")).toBe(true);
    expect(isValidImageRef("https://cdn.example.com/a.png?w=200")).toBe(true);
    expect(isValidImageRef("http://localhost:9000/a.png")).toBe(true);
  });

  it("rejects ? and # in local paths", () => {
    expect(isValidImageRef("/image/a.png?x=1")).toBe(false);
    expect(isValidImageRef("/image/a.png#top")).toBe(false);
  });

  it("rejects base64, protocol-relative, backslashes and other schemes", () => {
    expect(isValidImageRef("data:image/png;base64,AAAA")).toBe(false);
    expect(isValidImageRef("//evil.com/a.png")).toBe(false);
    expect(isValidImageRef("/image\\a.png")).toBe(false);
    expect(isValidImageRef("javascript:alert(1)")).toBe(false);
    expect(isValidImageRef("ftp://x/a.png")).toBe(false);
    expect(isValidImageRef("image.png")).toBe(false);
    expect(isValidImageRef("")).toBe(false);
  });
});

describe("isDataImage", () => {
  it("spots embedded images, which can be shown but never saved", () => {
    expect(isDataImage("data:image/png;base64,AAAA")).toBe(true);
    expect(isDataImage("  DATA:image/jpeg;base64,AAAA")).toBe(true);
    expect(isDataImage("/image/a.png")).toBe(false);
    expect(isDataImage("data:text/html,hi")).toBe(false);
    expect(isDataImage(undefined)).toBe(false);
    expect(isValidImageRef("data:image/png;base64,AAAA")).toBe(false);
  });
});
