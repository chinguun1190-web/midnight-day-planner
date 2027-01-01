import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/minii-mungu.html", "utf8");
const dash = readFileSync("tools/dash/dash.js", "utf8");

describe("dashboard add-on widgets", () => {
  it("registers receivables, savings and Sonako as selectable dashboard widgets", () => {
    for (const [id, selector] of [
      ["receivables", "#mmRecv"],
      ["savings", "#mmSave"],
      ["sonako", "#mmSonakoDash"],
    ] as const) {
      expect(dash).toContain(`['${id}','${selector}'`);
    }
  });

  it("keeps the add-on sources and their inline copies synchronized", () => {
    for (const [marker, closing, file] of [
      ["<script id=\"mm-dash-js\"", "</script>", "tools/dash/dash.js"],
      ["<script id=\"mm-lend-js\"", "</script>", "tools/dash/lend.cjs"],
      ["<script id=\"mm-savings-js\"", "</script>", "tools/dash/savings.cjs"],
      ["<script id=\"mm-sonako-js\"", "</script>", "tools/dash/sonako.js"],
      ["<style id=\"mm-sonako-css\"", "</style>", "tools/dash/sonako.css"],
    ] as const) {
      const start = html.indexOf(">", html.indexOf(marker)) + 1;
      const end = html.indexOf(closing, start);
      expect(start).toBeGreaterThan(0);
      expect(end).toBeGreaterThan(start);
      expect(html.slice(start, end).trim()).toBe(readFileSync(file, "utf8").trim());
    }
  });
});

type DashboardDefaults = {
  layout?: number;
  order: string[];
  size: Record<string, number>;
  hide: Record<string, number>;
};

function defaultsFor(mobile: boolean): DashboardDefaults {
  const widgetStart = dash.indexOf("var W=[");
  const widgetEnd = dash.indexOf("];", widgetStart) + 2;
  const defaultsStart = dash.indexOf("function defaults(){");
  const defaultsEnd = dash.indexOf("\nvar DEF=defaults();", defaultsStart);
  if (widgetStart < 0 || widgetEnd < 2 || defaultsStart < 0 || defaultsEnd < 0) {
    throw new Error("Dashboard preset source was not found");
  }
  const source = `${dash.slice(widgetStart, widgetEnd)}\nvar MOB=${mobile};\n${dash.slice(defaultsStart, defaultsEnd)}\nreturn defaults();`;
  return new Function(source)() as DashboardDefaults;
}

describe("new user dashboard preset", () => {
  it("matches the reference arrangement on desktop", () => {
    const preset = defaultsFor(false);
    expect(preset.order.slice(0, 9)).toEqual([
      "welcome",
      "balance",
      "expense",
      "plan",
      "chart",
      "calendar",
      "savings",
      "trade",
      "receivables",
    ]);
    expect(preset.size).toMatchObject({
      balance: 4,
      expense: 4,
      plan: 4,
      chart: 6,
      calendar: 6,
      savings: 6,
      trade: 6,
    });
    expect(preset.hide).toMatchObject({ receivables: 1, sonako: 1 });
  });

  it("uses the same content order on a new phone dashboard", () => {
    const preset = defaultsFor(true);
    expect(preset.order.slice(0, 8)).toEqual([
      "welcome",
      "balance",
      "expense",
      "plan",
      "chart",
      "calendar",
      "savings",
      "trade",
    ]);
    expect(preset.size).toMatchObject({ chart: 12, calendar: 12, savings: 12, trade: 12 });
    expect(preset.hide).toMatchObject({ receivables: 1, sonako: 1 });
    expect(preset.hide["chart"]).toBeUndefined();
  });
});
