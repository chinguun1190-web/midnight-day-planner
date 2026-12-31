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
