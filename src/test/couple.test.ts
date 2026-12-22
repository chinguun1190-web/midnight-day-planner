import { describe, expect, it } from "vitest";
import { coupleInput } from "@/lib/couple.functions";

describe("Couple request validation", () => {
  it("requires a specific invitation id for accepting a request", () => {
    expect(coupleInput.safeParse({ action: "accept", input: { id: "other-account" } }).success).toBe(false);
  });
  it("rejects negative shared goal amounts", () => {
    expect(coupleInput.safeParse({ action: "add", input: { kind: "goal", title: "Аялал", amount: -1 } }).success).toBe(false);
  });
  it("rejects unbounded support messages", () => {
    expect(coupleInput.safeParse({ action: "add", input: { kind: "note", title: "а".repeat(201) } }).success).toBe(false);
  });
  it("accepts explicit money sharing and explicit revocation", () => {
    for (const share of [true, false]) {
      expect(coupleInput.parse({ action: "profile", input: { name: "Хайрт", share, money: "500,000 ₮" } }).input.share).toBe(share);
    }
  });
});
