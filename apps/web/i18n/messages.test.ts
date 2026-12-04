import { describe, expect, it } from "vitest";
import { MESSAGES } from "./messages";

type Tree = { [key: string]: string | Tree };

function keys(tree: Tree, prefix = ""): string[] {
  return Object.entries(tree).flatMap(([k, v]) => (typeof v === "string" ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`)));
}

describe("messages", () => {
  it("Thai has exactly the same keys as English (nothing missing, nothing stale)", () => {
    const en = keys(MESSAGES.en as unknown as Tree).sort();
    const th = keys(MESSAGES.th as unknown as Tree).sort();
    expect(th.filter((k) => !en.includes(k))).toEqual([]);
    expect(en.filter((k) => !th.includes(k))).toEqual([]);
  });

  it("no Thai string is left empty", () => {
    const flat = (t: Tree): string[] => Object.values(t).flatMap((v) => (typeof v === "string" ? [v] : flat(v)));
    expect(flat(MESSAGES.th as unknown as Tree).filter((v) => v.trim() === "")).toEqual([]);
  });
});
