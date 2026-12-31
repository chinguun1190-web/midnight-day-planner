import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const { held, saved, stats, deposit, withdraw, goalFrom } = createRequire(import.meta.url)(
  "../../tools/dash/savings.cjs",
);
const goal = { id: "g1", name: "Аялал", target: 600_000, due: "2027-06-01", created: "2027-01-01", moves: [] };
const state = { goals: [goal] };

describe("savings goals", () => {
  it("needs a name and a target amount", () => {
    expect(() => goalFrom({ name: " ", target: 100 }, null, "x", "2027-01-01")).toThrow();
    expect(() => goalFrom({ name: "Машин", target: 0 }, null, "x", "2027-01-01")).toThrow();
    expect(goalFrom({ name: " Машин ", target: "5000000", due: "" }, null, "x", "2027-01-01")).toMatchObject({
      name: "Машин",
      target: 5_000_000,
      moves: [],
    });
  });
  it("takes a deposit out of the money balance", () => {
    const next = deposit(state, "g1", 100_000, 250_000, "2027-01-01", "m1");
    expect(saved(next.goals[0])).toBe(100_000);
    expect(held(next)).toBe(100_000); // the app shows cash − held
  });
  it("refuses a deposit larger than the money balance", () => {
    expect(() => deposit(state, "g1", 300_000, 250_000, "2027-01-01", "m1")).toThrow("хүрэлцэхгүй");
    expect(() => deposit(state, "g1", 1, 0, "2027-01-01", "m1")).toThrow();
  });
  it("returns withdrawn money to the balance but never more than was saved", () => {
    const filled = deposit(state, "g1", 100_000, 250_000, "2027-01-01", "m1");
    expect(held(withdraw(filled, "g1", 40_000, "2027-01-02", "m2"))).toBe(60_000);
    expect(() => withdraw(filled, "g1", 100_001, "2027-01-02", "m2")).toThrow();
  });
  it("shows progress and the monthly amount needed by the target date", () => {
    const filled = deposit(state, "g1", 100_000, 250_000, "2027-01-01", "m1");
    expect(stats(filled.goals[0], "2027-01-01")).toMatchObject({
      saved: 100_000,
      remaining: 500_000,
      percent: 16,
      monthly: 100_000,
    });
  });
});

describe("shipped app subtracts savings from «Мөнгөний үлдэгдэл»", () => {
  const html = readFileSync("public/minii-mungu.html", "utf8");
  it("reduces the cash total by what savings hold", () => {
    expect(html).toContain("-(window.__mmSavingsHeld?window.__mmSavingsHeld():0)");
    expect(html).toContain("window.__mmRefresh=");
  });
});
