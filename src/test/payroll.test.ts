import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Record = {
  type: string;
  amount: number;
  deduct?: boolean;
  mealPercent?: number;
};

const html = readFileSync("public/minii-mungu.html", "utf8");
const start = html.indexOf("Zn=a=>");
const end = html.indexOf(",dL=", start);
if (start < 0 || end < 0) throw new Error("Finance record formulas were not found");
const formulas = html.slice(start, end);
const { cashDelta, salaryDelta } = new Function(
  `var ${formulas}; return { cashDelta: jo, salaryDelta: Yn };`,
)() as {
  cashDelta: (record: Record) => number;
  salaryDelta: (record: Record) => number;
};

describe("salary received records", () => {
  it("adds received salary to total money and deducts it from salary due", () => {
    const record = { type: "payroll", amount: 500_000 };
    expect(cashDelta(record)).toBe(500_000);
    expect(salaryDelta(record)).toBe(-500_000);
  });

  it("keeps salary advances out of total money while deducting them from salary due", () => {
    const record = { type: "salary", amount: 200_000 };
    expect(cashDelta(record)).toBe(0);
    expect(salaryDelta(record)).toBe(-200_000);
  });
});
