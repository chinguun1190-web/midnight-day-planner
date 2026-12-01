import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const { plan } = createRequire(import.meta.url)("../../tools/dash/lend.cjs");
const loan = { amount: 1_000_000, rate: 3, months: 10, payday: 15, date: "2026-12-01" };

describe("loan interest plan", () => {
  it("charges monthly interest on the principal", () => {
    const p = plan(loan, 0, "2026-12-01");
    expect(p.interest).toBe(30_000);
    expect(p.total).toBe(1_300_000);
    expect(p.monthly).toBe(130_000);
  });
  it("schedules the next payment on the chosen day of the following month", () => {
    expect(plan(loan, 0, "2026-12-01").next).toBe("2027-01-15");
    expect(plan(loan, 130_000, "2027-01-16").next).toBe("2027-02-15");
  });
  it("subtracts payments from what remains", () => {
    expect(plan(loan, 260_000, "2027-02-16").remaining).toBe(1_040_000);
  });
  it("has no interest when the rate is zero", () => {
    expect(plan({ ...loan, rate: 0 }, 0).total).toBe(1_000_000);
  });
});
