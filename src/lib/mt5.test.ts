import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { convert, merge } = require("../../tools/dash/mt5.cjs");
const id = "592ce504-939f-4091-a473-24206c1bd946";
const account = { currency: "USD" };
const entry = {
  id: "1",
  positionId: "42",
  type: "DEAL_TYPE_BUY",
  entryType: "DEAL_ENTRY_IN",
  symbol: "EURUSD",
  time: "2026-01-01T10:00:00Z",
  profit: 0,
  commission: -1,
  fee: -0.25,
};
const exit = {
  id: "2",
  positionId: "42",
  type: "DEAL_TYPE_SELL",
  entryType: "DEAL_ENTRY_OUT",
  symbol: "EURUSD",
  time: "2026-01-02T18:00:00Z",
  profit: 12.5,
  commission: -1,
  swap: -0.5,
  fee: -0.25,
};
const deals = [entry, exit];

describe("MT5 conversion", () => {
  it("groups a position, uses Ulaanbaatar close date and includes all fees", () => {
    expect(convert(id, account, [exit, entry])).toEqual([
      {
        id: `mt5:${id}:42`,
        date: "2026-01-03",
        symbol: "EURUSD",
        side: "long",
        bias: "neutral",
        status: "closed",
        pnl: 950,
        plan: "",
        note: "",
        checks: [],
        images: [],
      },
    ]);
  });
  it("takes short side from the entry rather than the exit", () => {
    expect(
      convert(id, account, [
        { ...entry, type: "DEAL_TYPE_SELL" },
        { ...exit, type: "DEAL_TYPE_BUY" },
      ])[0].side,
    ).toBe("short");
  });
  it("groups scale-outs and deduplicates provider deal IDs", () => {
    const partial = {
      ...exit,
      id: "3",
      time: "2026-01-02T11:00:00Z",
      profit: 2,
      commission: 0,
      swap: 0,
      fee: 0,
    };
    const trades = convert(id, account, [entry, exit, partial, exit, entry]);
    expect(trades).toHaveLength(1);
    expect(trades[0].pnl).toBe(1150);
  });
  it("requires entry and exit, ignores balance records and unsafe reversals", () => {
    expect(convert(id, account, [entry])).toEqual([]);
    expect(convert(id, account, [exit])).toEqual([]);
    expect(convert(id, account, [{ ...entry, type: "DEAL_TYPE_BALANCE" }, exit])).toEqual([]);
    expect(
      convert(id, account, [...deals, { ...entry, id: "3", entryType: "DEAL_ENTRY_INOUT" }]),
    ).toEqual([]);
  });
  it("rejects non-USD accounts with a clear error", () => {
    expect(() => convert(id, { currency: "EUR" }, deals)).toThrow("USD");
  });
  it("keeps stable account-scoped IDs under 100 characters and rounds cents", () => {
    const p = "9".repeat(40);
    const d = [
      { ...entry, positionId: p, commission: 0, fee: 0 },
      { ...exit, positionId: p, profit: -1.005, commission: 0, swap: 0, fee: 0 },
    ];
    const a = convert(id.toUpperCase(), account, d)[0];
    expect(a.id.length).toBeLessThanOrEqual(100);
    expect(a.id).toBe(convert(id, account, [...d].reverse())[0].id);
    expect(a.pnl).toBe(-101);
  });
});
describe("MT5 journal merge", () => {
  it("preserves manual data, edited fields and unrelated journal state without mutation", () => {
    const manual = { id: "manual-1", note: "manual", images: ["image"] };
    const imported = {
      ...convert(id, account, deals)[0],
      pnl: 1,
      note: "my note",
      plan: "my plan",
      bias: "bullish",
      checks: ["rule"],
      images: ["photo"],
    };
    const journal = {
      rev: 7,
      trades: [manual, imported],
      lessons: ["lesson"],
      goals: ["goal"],
      checks: ["check"],
      extra: "keep",
    };
    const snapshot = JSON.stringify(journal);
    const next = merge(journal, id, account, deals);
    expect(next.rev).toBe(8);
    expect(next.trades[0]).toBe(manual);
    expect(next.trades[1]).toEqual({ ...imported, pnl: 950 });
    for (const key of ["lessons", "goals", "checks", "extra"])
      expect(next[key]).toBe(journal[key as keyof typeof journal]);
    expect(JSON.stringify(journal)).toBe(snapshot);
    expect(merge(next, id, account, [...deals, ...deals]).trades).toEqual(next.trades);
  });
  it("deduplicates imported IDs, retains other accounts and never wipes on empty input", () => {
    const imported = convert(id, account, deals)[0];
    const unrelated = { id: "mt5:another-account:42", note: "keep" };
    const journal = {
      rev: 1,
      trades: [imported, imported, unrelated],
      lessons: [],
      goals: [],
      checks: [],
    };
    expect(merge(journal, id, account, deals).trades).toEqual([imported, unrelated]);
    expect(merge(journal, id, account, []).trades).toEqual(journal.trades);
  });
  it("appends new imports once and rejects invalid stored journals rather than resetting them", () => {
    const journal = { rev: 0, trades: [], lessons: [], goals: [], checks: [] };
    const once = merge(journal, id, account, deals);
    expect(once.trades).toHaveLength(1);
    expect(merge(once, id, account, deals).trades).toHaveLength(1);
    expect(() => merge(undefined, id, account, deals)).toThrow();
  });
});
