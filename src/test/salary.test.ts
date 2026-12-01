import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const { compute, paydayDate } = createRequire(import.meta.url)("../../tools/dash/salary.cjs");
const days = { "2026-12-01": 1, "2026-12-02": 1, "2026-12-03": 1, "2026-11-30": 1 };
const base = { enabled: true, salary: 2_000_000, payday: 25, mealAmount: 10_000, days };

describe("monthly salary mode", () => {
  it("counts only worked days in the selected month", () => {
    expect(compute({ ...base, meal: "none" }, "2026-12").worked).toBe(3);
  });
  it("deducts meal money from salary when meal is deducted", () => {
    const r = compute({ ...base, meal: "deduct" }, "2026-12");
    expect(r.net).toBe(1_970_000);
    expect(r.allowance).toBe(0);
  });
  it("pays daily meal money on top without reducing salary", () => {
    const r = compute({ ...base, meal: "daily" }, "2026-12");
    expect(r.net).toBe(2_000_000);
    expect(r.allowance).toBe(30_000);
  });
  it("moves payday to the last day in short months", () => {
    expect(paydayDate("2026-02", 31)).toBe("2026-02-28");
  });
});
