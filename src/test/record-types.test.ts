import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Saved records of a type the app no longer knows make the whole app refuse to load them
// ("Хадгалсан бүртгэлийг уншиж чадсангүй") and every total shows 0.
describe("Shipped app keeps every record type users already saved", () => {
  const html = readFileSync("public/minii-mungu.html", "utf8");
  it("still accepts «Цалин авсан» (payroll) records", () => {
    expect(html).toContain('payroll:"');
    expect(html).toContain('a.type==="payroll"');
  });
  it("still exposes the dated-entry bridge used by calendar double-click", () => {
    expect(html).toContain("window.__mmOpenEntry=");
  });
});
