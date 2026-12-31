import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("tools/dash/sonako.css", "utf-8");
const mobile = readFileSync("tools/dash/mobile.css", "utf-8");
const html = readFileSync("public/minii-mungu.html", "utf-8");
const page = readFileSync("src/components/mp-finance-page.tsx", "utf-8");
const js = readFileSync("tools/dash/sonako.js", "utf-8");

const LEFT_ANCHOR = "#sonakoLaunch{position:fixed;left:calc(var(--mm-rail,74px) + 26px);right:auto;bottom:18px;";
const LEFT_PHONE = "html.v3 body #sonakoLaunch{left:14px!important;right:auto!important;";

describe("Sonako launcher placement", () => {
  it("anchors the launcher to the left so the exit button stays reachable", () => {
    expect(css).toContain(LEFT_ANCHOR);
    expect(mobile).toContain(LEFT_PHONE);
  });

  it("keeps the copies inlined into the HTML shell in sync", () => {
    expect(html).toContain(LEFT_ANCHOR);
    expect(html).toContain(LEFT_PHONE);
  });

  it("no longer shows the Pro days badge over the app", () => {
    expect(page).not.toContain("membership.daysLeft");
    expect(page).not.toContain("fixed bottom-3 right-3");
  });
});

const DRAG_CSS = "#sonakoLaunch{touch-action:none;-webkit-user-select:none;user-select:none;cursor:grab}";
const DRAG_JS = "function launchDrag(el){";

describe("Sonako launcher dragging", () => {
  it("lets the launcher be dragged and remembers where it was put", () => {
    expect(js).toContain(DRAG_JS);
    expect(js).toContain("LAUNCH_KEY='mm-sonako-pos'");
    expect(js).toContain("localStorage.setItem(LAUNCH_KEY");
    expect(css).toContain(DRAG_CSS);
    expect(css).toContain("#sonakoLaunch.mm-launch-drag{");
  });

  it("keeps the draggable launcher copies inlined into the HTML shell in sync", () => {
    expect(html).toContain(DRAG_JS);
    expect(html).toContain(DRAG_CSS);
  });
});
