import { describe, expect, it } from "vitest";
import { AUTH_CONFIGURED, canOptimizeImage, isFirebaseConfigured } from "./config";

describe("canOptimizeImage", () => {
  it("optimizes local paths only by default", () => {
    expect(canOptimizeImage("/image/product_1_1.png", [])).toBe(true);
    expect(canOptimizeImage("//evil.com/x.png", [])).toBe(false);
    expect(canOptimizeImage("https://cdn.example.com/x.png", [])).toBe(false);
    expect(canOptimizeImage("http://localhost:9000/x.png", [])).toBe(false);
  });

  it("optimizes an https host only when it is configured", () => {
    expect(canOptimizeImage("https://cdn.example.com/x.png", ["cdn.example.com"])).toBe(true);
    expect(canOptimizeImage("https://CDN.example.com/x.png", ["cdn.example.com"])).toBe(true);
    expect(canOptimizeImage("https://other.example.com/x.png", ["cdn.example.com"])).toBe(false);
    expect(canOptimizeImage("http://cdn.example.com/x.png", ["cdn.example.com"])).toBe(false);
    expect(canOptimizeImage("not a url", ["cdn.example.com"])).toBe(false);
  });
});

describe("isFirebaseConfigured", () => {
  const full = { apiKey: "k", authDomain: "x.firebaseapp.com", projectId: "p", appId: "1:2:web:3", storageBucket: "", messagingSenderId: "" };

  it("needs the API key, auth domain, project id and app id", () => {
    expect(isFirebaseConfigured(full)).toBe(true);
    expect(isFirebaseConfigured({ ...full, apiKey: "" })).toBe(false);
    expect(isFirebaseConfigured({ ...full, authDomain: "" })).toBe(false);
    expect(isFirebaseConfigured({ ...full, projectId: "" })).toBe(false);
    expect(isFirebaseConfigured({ ...full, appId: "" })).toBe(false);
    expect(isFirebaseConfigured({})).toBe(false);
  });

  it("is off with no env vars, so public pages still work", () => {
    expect(AUTH_CONFIGURED).toBe(false);
  });
});
