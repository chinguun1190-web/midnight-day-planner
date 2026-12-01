import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const { plan, calendarReceivables } = createRequire(import.meta.url)("../../tools/dash/lend.cjs");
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

describe("dashboard receivable calendar", () => {
  it("marks each monthly receivable date including interest", () => {
    const dates = calendarReceivables([{ ...loan, name: "Бат" }]);
    expect(dates["2027-01-15"]).toEqual({ amount: 130_000, names: ["Бат"] });
    expect(dates["2027-10-15"].amount).toBe(130_000);
    expect(Object.keys(dates)).toHaveLength(10);
  });
  it("removes paid instalments and keeps only the unpaid part", () => {
    const dates = calendarReceivables([{ ...loan, payments: [{ amount: 150_000 }] }]);
    expect(dates["2027-01-15"]).toBeUndefined();
    expect(dates["2027-02-15"].amount).toBe(110_000);
  });
  it("does not mark fully received loans", () => {
    expect(calendarReceivables([{ ...loan, payments: [{ amount: 1_300_000 }] }])).toEqual({});
  });
  it("combines receivables due on the same day", () => {
    const dates = calendarReceivables([{ ...loan, name: "Бат" }, { ...loan, name: "Дорж" }]);
    expect(dates["2027-01-15"]).toEqual({ amount: 260_000, names: ["Бат", "Дорж"] });
  });
  it("clamps the payment day to the end of short months", () => {
    const dates = calendarReceivables([{ ...loan, date: "2027-01-01", payday: 31 }]);
    expect(dates["2027-02-28"].amount).toBe(130_000);
    expect(dates["2027-03-31"].amount).toBe(130_000);
  });
});
