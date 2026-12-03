import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it.each([
    ["/%09/evil.com"],
    ["/\n/evil.com"],
    ["/\t/evil.com"],
    ["//evil.com"],
    ["///evil.com"],
    ["/\\evil.com"],
    ["/\\\\evil.com"],
    ["\\\\evil.com"],
    ["https://evil.com"],
    ["http://localhost:3200.evil.com/"],
    ["javascript:alert(1)"],
    ["data:text/html,hi"],
    ["account"],
    [""],
  ])("rejects %j", (value) => {
    expect(safeNext(value)).toBe("/");
  });

  it("uses the given fallback", () => {
    expect(safeNext("//evil.com", "/account")).toBe("/account");
    expect(safeNext(undefined, "/account")).toBe("/account");
  });

  it("keeps same-origin paths with query and hash", () => {
    expect(safeNext("/account?tab=orders#x")).toBe("/account?tab=orders#x");
    expect(safeNext("/#book")).toBe("/#book");
    expect(safeNext("/checkout")).toBe("/checkout");
    expect(safeNext("/shop?q=oil&sale=true")).toBe("/shop?q=oil&sale=true");
  });

  it("accepts an absolute URL only when it is a path on this origin", () => {
    // Only paths are accepted at all, so an absolute same-origin URL is refused too.
    expect(safeNext("http://localhost:3000/account", "/", "http://localhost:3000")).toBe("/");
  });

  it("never returns something that starts with // or contains a backslash", () => {
    for (const v of ["/%5C%5Cevil.com", "/a/../../evil.com", "/%2F%2Fevil.com", "/%09/evil.com"]) {
      const out = safeNext(v);
      expect(out.startsWith("//")).toBe(false);
      expect(out.includes("\\")).toBe(false);
    }
  });
});
