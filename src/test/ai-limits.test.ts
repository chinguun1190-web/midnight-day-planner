import { describe, expect, it } from "vitest";
import { rateLimitMessage, sseDelta } from "@/lib/ai-limits";

describe("per-user AI rate limit", () => {
  it("allows requests under the limits", () => expect(rateLimitMessage(7, 199)).toBeNull());
  it("blocks at the per-minute limit", () => expect(rateLimitMessage(8, 10)).toMatch(/минут/));
  it("blocks at the daily limit", () => expect(rateLimitMessage(0, 200)).toMatch(/Өнөөдрийн/));
});

describe("NVIDIA stream parsing", () => {
  it("reads answer text", () =>
    expect(sseDelta('data: {"choices":[{"delta":{"content":"Сайн"}}]}')).toEqual({ delta: "Сайн" }));
  it("ignores reasoning-only chunks", () =>
    expect(sseDelta('data: {"choices":[{"delta":{"reasoning_content":"x"}}]}')).toEqual({}));
  it("detects the end marker", () => expect(sseDelta("data: [DONE]")).toEqual({ done: true }));
});
