import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type FinanceRecord = {
  type: string;
  amount: number;
  receivedCash?: boolean;
  payments?: Array<{ amount: number; affectsCash: boolean }>;
};

const html = readFileSync("public/minii-mungu.html", "utf8");
const start = html.indexOf("Zn=a=>");
const end = html.indexOf(",dL=", start);
if (start < 0 || end < 0) throw new Error("Finance record formulas were not found");
const formulas = html.slice(start, end);
const { cashDelta } = new Function(
  `var ${formulas}; return { cashDelta: jo };`,
)() as {
  cashDelta: (record: FinanceRecord) => number;
};

describe("debt cash-balance choice", () => {
  it("adds a new debt to total money when the option is selected", () => {
    const record = {
      type: "debt",
      amount: 500_000,
      receivedCash: true,
      payments: [],
    };
    expect(cashDelta(record)).toBe(500_000);
  });

  it("keeps total money unchanged when the option is not selected", () => {
    const record = {
      type: "debt",
      amount: 500_000,
      receivedCash: false,
      payments: [],
    };
    expect(cashDelta(record)).toBe(0);
  });
});
