import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const { compute, paydayDate, applyCalendarMode } = createRequire(import.meta.url)("../../tools/dash/salary.cjs");
const days = { "2026-12-01": 1, "2026-12-02": 1, "2026-12-03": 1, "2026-11-30": 1 };
const base = { enabled: true, salary: 2_000_000, payday: 25, mealAmount: 10_000, days };

describe("monthly salary mode", () => {
  it("replaces the regular calendar only while monthly salary is enabled", () => {
    const classes = new Set<string>();
    const section = { classList: { toggle(name: string, on: boolean) { if (on) classes.add(name); else classes.delete(name); } } };
    applyCalendarMode(section, { enabled: true });
    expect(classes.has("mm-monthly-calendar")).toBe(true);
    applyCalendarMode(section, { enabled: false });
    expect(classes.has("mm-monthly-calendar")).toBe(false);
  });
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
  it("deducts salary received in the selected month from monthly salary due", () => {
    const r = compute({ ...base, meal: "none" }, "2026-12", [
      { type: "payroll", date: "2026-12-14", amount: 400_000 },
      { type: "payroll", date: "2026-11-14", amount: 300_000 },
    ]);
    expect(r.paid).toBe(400_000);
    expect(r.net).toBe(1_600_000);
  });
});
