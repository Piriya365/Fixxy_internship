import { describe, expect, it } from "vitest";
import { MESSAGES } from "@/i18n/messages";
import { ApiRequestError } from "./api";
import { translateError } from "./error-message";

const tFor = (locale: "en" | "th") => (key: string, values?: Record<string, string | number>) =>
  (MESSAGES[locale].common.errors as Record<string, string>)[key]!.replace("{status}", String(values?.status ?? ""));

describe("translateError", () => {
  it("translates errors the client writes itself", () => {
    const offline = new ApiRequestError(0, ["Can't reach the FIXXY server."], "offline");
    expect(translateError(offline, tFor("th"))).toBe(MESSAGES.th.common.errors.offline);
    expect(translateError(new ApiRequestError(502, ["x"], "server"), tFor("th"))).toBe("เซิร์ฟเวอร์ขัดข้อง (รหัส 502)");
  });

  it("shows a message from the API as sent, and falls back to the generic text", () => {
    expect(translateError(new ApiRequestError(409, ["Only 2 in stock"]), tFor("th"))).toBe("Only 2 in stock");
    expect(translateError("weird", tFor("th"))).toBe(MESSAGES.th.common.errors.generic);
  });
});
