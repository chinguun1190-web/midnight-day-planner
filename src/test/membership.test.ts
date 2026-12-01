import { describe, expect, it } from "vitest";
import { membershipInput, membershipStatus } from "@/lib/membership";

const now = Date.parse("2026-12-01T00:00:00Z");
describe("Free / Pro membership", () => {
  it("retains the existing 30-day trial", () => {
    expect(membershipStatus("free", null, "2026-12-31T00:00:00Z", now)).toMatchObject({ plan: "free", status: "trial", daysLeft: 30 });
  });
  it("uses Pro only before its expiry", () => {
    expect(membershipStatus("pro", "2027-01-01T00:00:00Z", "2026-11-01T00:00:00Z", now)).toMatchObject({ plan: "pro", status: "active", daysLeft: 31 });
    expect(membershipStatus("pro", "2026-12-01T00:00:00Z", "2026-11-01T00:00:00Z", now)).toMatchObject({ plan: "free", status: "expired", daysLeft: 0 });
  });
  it("requires an expiry for Pro", () => {
    expect(membershipInput.safeParse({ userId: "a8d60785-453d-435d-a447-89bbc6c224a8", plan: "pro", trialEndsAt: "2026-12-31T00:00:00Z", expiresAt: null }).success).toBe(false);
  });
});