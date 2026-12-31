import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractRecords, visibleText } from "../lib/ai-records";

const { build } = createRequire(import.meta.url)("../../tools/dash/ai-records.cjs") as {
  build: (a: unknown, s: unknown, id: string) => Record<string, unknown>;
};
const today = "2027-01-01";
const line = '@@RECORD {"type":"expense","date":"2027-01-01","amount":12000,"category":"Хоол","note":"өдрийн хоол"}';

describe("Records the user asks the AI to add", () => {
  it("reads the record the assistant wrote and hides that line from the chat", () => {
    const full = `Бүртгэлээ.\n${line}`;
    expect(extractRecords(full, today)).toEqual([
      { type: "expense", date: today, amount: 12000, category: "Хоол", note: "өдрийн хоол" },
    ]);
    expect(visibleText(`${full}\n`, true).trimEnd()).toBe("Бүртгэлээ.");
  });
  it("never shows a half-streamed record line", () => {
    let shown = "";
    const full = `Бүртгэлээ.\n${line}\nБаярлалаа`;
    for (let i = 1; i <= full.length; i++) {
      const now = visibleText(full.slice(0, i));
      expect(now.startsWith(shown)).toBe(true);
      expect(now).not.toContain("@");
      shown = now;
    }
    expect(visibleText(full, true)).toBe("Бүртгэлээ.\nБаярлалаа");
  });
  it("drops records without an amount, with a guessed year or with a broken shape", () => {
    expect(extractRecords('@@RECORD {"type":"expense","date":"2027-01-01"}', today)).toEqual([]);
    expect(extractRecords('@@RECORD {"type":"expense","date":"2024-01-01","amount":5}', today)).toEqual([]);
    expect(extractRecords('@@RECORD {"type":"gift","date":"2027-01-01","amount":5}', today)).toEqual([]);
    expect(extractRecords('@@RECORD {"type":"debt","date":"2027-01-01","amount":5}', today)).toEqual([]);
    expect(extractRecords("@@RECORD {oops}", today)).toEqual([]);
  });
  it("saves an expense in the app's own record shape", () => {
    expect(build({ type: "expense", date: today, amount: 12000, category: "Хоол", note: "x" }, { rate: 140000, unit: "day", deduct: true, mealPercent: 70 }, "id1")).toEqual({
      id: "id1", type: "expense", date: today, amount: 12000, note: "x", quantity: 1, rate: 140000, unit: "day",
      category: "Хоол", deduct: true, mealPercent: 70, creditor: "", dueDate: today, receivedCash: false, payments: [],
    });
    expect(build({ type: "expense", date: today, amount: 1, category: "Кофе" }, {}, "a")["category"]).toBe("Бусад");
  });
  it("prices worked days from the saved pay rate and keeps a new debt out of the balance unless cash was received", () => {
    expect(build({ type: "work", date: today, quantity: 2 }, { rate: 140000, unit: "day" }, "a")["amount"]).toBe(280000);
    expect(() => build({ type: "work", date: today, quantity: 1 }, { rate: 0 }, "a")).toThrow();
    const debt = build({ type: "debt", date: today, amount: 50000, creditor: "Аав" }, {}, "a");
    expect(debt["receivedCash"]).toBe(false);
    expect(debt["creditor"]).toBe("Аав");
    expect(() => build({ type: "expense", date: today, amount: 0 }, {}, "a")).toThrow();
  });
  it("ships the same add-on inside the app and saves through the app's validated save", () => {
    const html = readFileSync("public/minii-mungu.html", "utf8");
    expect(html).toContain(readFileSync("tools/dash/ai-records.cjs", "utf8"));
    expect(html).toContain(readFileSync("tools/dash/sonako.js", "utf8"));
    expect(html).toContain("window.__mmSaveRecord=");
  });
});

import { recordLines, wantsRecord } from "../lib/ai-records";
describe("Missed record requests", () => {
  it("takes a second look only when a message states an amount with a money word", () => {
    expect(wantsRecord("unuudur hoolond 12000 zartsuullaa bvrtgeed ogooch")).toBe(true);
    expect(wantsRecord("Өнөөдөр унаанд 2000 төгрөг зарцууллаа")).toBe(true);
    expect(wantsRecord("Сайн уу, өнөөдөр ядарч байна")).toBe(false);
    expect(wantsRecord("Би 3 цаг унтлаа")).toBe(false);
  });
  it("accepts a record that carries empty fields copied from saved records", () => {
    expect(extractRecords('@@RECORD {"type":"income","date":"2027-01-01","amount":30000,"note":"","creditor":"","payments":[]}', "2027-01-01")).toEqual([
      { type: "income", date: "2027-01-01", amount: 30000 },
    ]);
  });
  it("replays saved records to the model in the same format", () => {
    expect(recordLines([{ type: "text", text: "x" }, { type: "records", records: [{ type: "income", date: "2027-01-01", amount: 5 }] }])).toBe(
      '\n@@RECORD {"type":"income","date":"2027-01-01","amount":5}',
    );
  });
});
