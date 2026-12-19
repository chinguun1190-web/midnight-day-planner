import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Exercise the password dialog shipped in the offline shell, with only Cloud Auth stubbed.
const html = readFileSync("public/minii-mungu.html", "utf8");
const start = html.indexOf("function pwModal(rec)");
const end = html.indexOf("window.__mmRecover=", start);
if (start < 0 || end < 0) throw new Error("Password dialog not found");
const source = html.slice(start, end);

function dialog(result: { error?: string }) {
  const changePassword = vi.fn().mockResolvedValue(result);
  const toast = vi.fn();
  const api = { account: () => Promise.resolve({ hasPassword: true }), changePassword };
  const q = (selector: string, root: HTMLElement) => root.querySelector(selector);
  const pw = (id: string) => `<input id="${id}">`;
  const modal = (_title: string, body: string, mount: (el: HTMLElement) => void) => {
    const el = document.createElement("div");
    el.innerHTML = body;
    document.body.appendChild(el);
    mount(el);
  };
  const open = new Function("parent", "q", "modal", "pw", "meter", "wire", "str", "er", "toast",
    `${source};return pwModal;`)(
    { __mmAuth: api }, q, modal, pw, () => "", () => {}, () => 3,
    (el: HTMLElement, msg: string) => { const error = q("#er", el); if (error) error.textContent = msg; }, toast,
  ) as (recovery: boolean) => void;
  return { open, changePassword, toast };
}
function fill(id: string, value: string) {
  const input = document.getElementById(id) as HTMLInputElement | null;
  if (!input) throw new Error(`Missing ${id}`);
  input.value = value;
}
async function settle() { await Promise.resolve(); await Promise.resolve(); }
function submit() { (document.getElementById("ok") as HTMLButtonElement).click(); }
beforeEach(() => { document.body.innerHTML = ""; });
describe("Profile password security", () => {
  it("requires the current password during normal change", async () => {
    const d = dialog({}); d.open(false); await settle();
    fill("p1", "New-pass-8354"); fill("p2", "New-pass-8354"); submit();
    expect(d.changePassword).not.toHaveBeenCalled();
    expect(document.getElementById("er")?.textContent).toBe("Одоогийн нууц үгээ оруулна уу.");
  });
  it("rejects mismatched new passwords before saving", async () => {
    const d = dialog({}); d.open(false); await settle();
    fill("p0", "Old-pass-1234"); fill("p1", "New-pass-8354"); fill("p2", "Other-pass-1234"); submit();
    expect(d.changePassword).not.toHaveBeenCalled();
    expect(document.getElementById("er")?.textContent).toBe("Нууц үг таарахгүй байна.");
  });
  it("never claims success when Cloud Auth rejects the change", async () => {
    const d = dialog({ error: "Одоогийн нууц үг буруу байна." }); d.open(false); await settle();
    fill("p0", "Wrong-pass-1234"); fill("p1", "New-pass-8354"); fill("p2", "New-pass-8354"); submit(); await settle();
    expect(d.changePassword).toHaveBeenCalledWith("Wrong-pass-1234", "New-pass-8354", false);
    expect(document.getElementById("er")?.textContent).toBe("Одоогийн нууц үг буруу байна.");
    expect(d.toast).not.toHaveBeenCalled();
  });
  it("recovery submits the new password and closes only after success", async () => {
    const d = dialog({}); d.open(true); await settle();
    expect(document.getElementById("p0")).toBeNull();
    fill("p1", "New-pass-8354"); fill("p2", "New-pass-8354"); submit(); await settle();
    expect(d.changePassword).toHaveBeenCalledWith("", "New-pass-8354", true);
    expect(document.getElementById("ok")).toBeNull();
    expect(d.toast).toHaveBeenCalledWith("Нууц үг солигдлоо ✓");
  });
});
