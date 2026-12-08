(function (root) {
  "use strict";
  const KEY = "mm-mt5";
  const isTrade = (d) => d.type === "DEAL_TYPE_BUY" || d.type === "DEAL_TYPE_SELL";
  function convert(accountId, account, deals) {
    if (String(account.currency).toUpperCase() !== "USD")
      throw new Error("Одоогоор зөвхөн USD данс дэмжинэ. Валют хөрвүүлэхгүй.");
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(accountId))
      throw new Error("Дансны ID буруу байна.");
    const groups = new Map(),
      seen = new Set();
    for (const d of deals) {
      if (!isTrade(d) || !d.positionId || seen.has(String(d.id))) continue;
      seen.add(String(d.id));
      const id = String(d.positionId);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(d);
    }
    const result = [];
    for (const [position, group] of groups) {
      // MetaTrader position tickets are decimal strings; avoid lossy ID hashing.
      if (!/^\d{1,40}$/.test(position)) continue;
      group.sort(
        (a, b) =>
          Date.parse(a.time) - Date.parse(b.time) || String(a.id).localeCompare(String(b.id)),
      );
      const entry = group.find((d) => d.entryType === "DEAL_ENTRY_IN");
      const exits = group.filter(
        (d) => d.entryType === "DEAL_ENTRY_OUT" || d.entryType === "DEAL_ENTRY_OUT_BY",
      );
      // Reversals need volume allocation; do not silently misclassify them.
      if (!entry || !exits.length || group.some((d) => d.entryType === "DEAL_ENTRY_INOUT"))
        continue;
      const closed = new Date(exits[exits.length - 1].time);
      if (!Number.isFinite(closed.getTime())) continue;
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Ulaanbaatar",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(closed);
      const part = (name) => parts.find((p) => p.type === name).value;
      const net = group.reduce(
        (sum, d) =>
          sum +
          ["profit", "commission", "swap", "fee"].reduce(
            (n, k) => n + (Number.isFinite(d[k]) ? d[k] : 0),
            0,
          ),
        0,
      );
      result.push({
        id: `mt5:${accountId.toLowerCase()}:${position}`,
        date: `${part("year")}-${part("month")}-${part("day")}`,
        symbol: entry.symbol || "",
        side: entry.type === "DEAL_TYPE_BUY" ? "long" : "short",
        bias: "neutral",
        status: "closed",
        pnl: Math.sign(net) * Math.round((Math.abs(net) + Number.EPSILON) * 100),
        plan: "",
        note: "",
        checks: [],
        images: [],
      });
    }
    return result.sort((a, b) => a.id.localeCompare(b.id));
  }
  function merge(journal, accountId, account, deals) {
    if (!journal || !Array.isArray(journal.trades) || !Number.isSafeInteger(journal.rev))
      throw new Error("Тэмдэглэлийн өгөгдлийг шалгана уу.");
    const incoming = convert(accountId, account, deals),
      byId = new Map(incoming.map((t) => [t.id, t]));
    const seen = new Set(),
      trades = [];
    for (const old of journal.trades) {
      const fresh = byId.get(old.id);
      if (!fresh) {
        trades.push(old);
        continue;
      } // Never remove manual or unrelated data.
      if (seen.has(old.id)) continue;
      seen.add(old.id);
      const next = { ...old, ...fresh };
      for (const key of ["note", "plan", "checks", "images", "bias"])
        if (Object.prototype.hasOwnProperty.call(old, key)) next[key] = old[key];
      trades.push(next);
    }
    for (const trade of incoming) if (!seen.has(trade.id)) trades.push(trade);
    return { ...journal, trades, rev: journal.rev + 1 };
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { convert, merge };
    return;
  }
  if (!root || !root.document) return;
  root.__mmMt5Addon = { convert, merge };
  let busy = false,
    pendingReload = false;
  function settings() {
    try {
      return JSON.parse(root.localStorage.getItem(KEY) || "{}");
    } catch {
      return {};
    }
  }
  function token() {
    return (
      root.sessionStorage.getItem(KEY + "-token") || root.localStorage.getItem(KEY + "-token") || ""
    );
  }
  function persist(form) {
    const values = Object.fromEntries(new FormData(form));
    const remember = form.elements.remember.checked;
    // Remove any previously remembered credential before changing storage mode.
    root.localStorage.removeItem(KEY + "-token");
    root.sessionStorage.removeItem(KEY + "-token");
    (remember ? root.localStorage : root.sessionStorage).setItem(KEY + "-token", values.token);
    root.localStorage.setItem(
      KEY,
      JSON.stringify({
        accountId: values.accountId,
        region: values.region,
        enabled: form.elements.enabled.checked,
        remember,
      }),
    );
  }
  function writeJournal(accountId, account, deals) {
    return new Promise((resolve, reject) => {
      const request = root.indexedDB.open(
        "my-trading-journal-592ce504-939f-4091-a473-24206c1bd946",
      );
      request.onupgradeneeded = () => {
        request.transaction.abort();
      };
      request.onerror = () => reject(new Error("Тэмдэглэлээ эхлээд нээнэ үү."));
      request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("state")) {
          db.close();
          reject(new Error("Тэмдэглэл олдсонгүй."));
          return;
        }
        const tx = db.transaction("state", "readwrite"),
          store = tx.objectStore("state");
        let changed = false;
        const read = store.get("journal");
        read.onsuccess = () => {
          try {
            const old = read.result,
              next = merge(old, accountId, account, deals);
            changed = JSON.stringify(old.trades) !== JSON.stringify(next.trades);
            if (changed) store.put(next, "journal");
          } catch {
            tx.abort();
          }
        };
        tx.oncomplete = () => {
          db.close();
          resolve(changed);
        };
        tx.onabort = tx.onerror = () => {
          db.close();
          reject(new Error("Тэмдэглэл хадгалагдсангүй. Өгөгдлийг өөрчлөөгүй."));
        };
      };
    });
  }
  function reloadIfSafe() {
    const frame = root.document.getElementById("fr_trading"),
      doc = frame && frame.contentDocument;
    if (
      !pendingReload ||
      !doc ||
      root.document.querySelector(".mmMt5") ||
      doc.querySelector('[aria-modal="true"],dialog[open],[role="dialog"],.modal,.overlay')
    )
      return;
    pendingReload = false;
    frame.contentWindow.location.reload();
  }
  async function sync() {
    const cfg = settings();
    if (busy || !cfg.enabled || !token()) return;
    busy = true;
    const output = root.document.querySelector(".mmMt5 output");
    try {
      if (!root.parent.__mmMt5 || typeof root.parent.__mmMt5.sync !== "function")
        throw new Error("MT5 холболтын гүүр хараахан идэвхжээгүй байна.");
      const response = await root.parent.__mmMt5.sync({
        accountId: cfg.accountId,
        region: cfg.region,
        token: token(),
      });
      if (!response.ok) throw new Error(response.error);
      pendingReload =
        (await writeJournal(cfg.accountId, response.account, response.deals)) || pendingReload;
      if (output)
        output.textContent = response.truncated
          ? "Хэсэгчилсэн түүх татлаа. Бүх түүх багтаагүй байж болно."
          : "Синк хийгдлээ.";
      reloadIfSafe();
    } catch {
      if (output)
        output.textContent =
          "Синк хийгдсэнгүй. USD данс, токен, бүс болон холболтоо шалгана уу. Холболтын гүүр идэвхжсэн байх шаардлагатай.";
    } finally {
      busy = false;
    }
  }
  function open() {
    if (root.document.querySelector(".mmMt5")) return;
    const panel = root.document.createElement("dialog");
    panel.className = "mmMt5";
    panel.innerHTML =
      '<form><h2>MT5 автомат синк</h2><ol><li><a href="https://app.metaapi.cloud/" target="_blank" rel="noopener noreferrer">MetaApi</a>-д өөрийн бүртгэл үүсгэнэ. Үйлчилгээний үнэ, нөхцөлийг шалгана уу.</li><li>MT5 дансаа нэмж брокерын сервер, дансны дугаар, унших эрхтэй нууц үгээ оруулна. Эдгээрийг энэ аппд бүү оруул.</li><li>Дансаа deploy хийж connected болтол хүлээнэ. Account ID, region болон API токеноо MetaApi самбараас хуулна.</li><li>Доор оруулаад синк асаана. Зөвхөн USD данс дэмжинэ. Токен серверт зөвхөн хүсэлтийн хугацаанд дамжина.</li></ol><label>Account ID<input name="accountId" required placeholder="UUID"></label><label>Region<input name="region" required pattern="[a-z][a-z0-9-]{0,31}" placeholder="new-york"></label><label>API токен<input name="token" type="password" required autocomplete="off"></label><label><input name="remember" type="checkbox">Токеныг энэ төхөөрөмжид санах (localStorage; зөвхөн итгэлтэй төхөөрөмж)</label><label><input name="enabled" type="checkbox">5 минут тутам автоматаар синк хийх</label><p>Санахгүй бол токен зөвхөн энэ табын sessionStorage-д хадгалагдана. Апп нээлттэй үед синк ажиллана. Синкээс өмнө тэмдэглэлээ хадгалж, засварлах цонхоо хаана уу.</p><output aria-live="polite"></output><footer><button type="submit">Хадгалах, синк</button><button type="button" data-close>Хаах</button></footer></form>';
    root.document.body.appendChild(panel);
    const cfg = settings(),
      form = panel.querySelector("form");
    form.elements.accountId.value = cfg.accountId || "";
    form.elements.region.value = cfg.region || "";
    form.elements.token.value = token();
    form.elements.remember.checked = !!cfg.remember;
    form.elements.enabled.checked = !!cfg.enabled;
    form.onsubmit = (event) => {
      event.preventDefault();
      try {
        persist(form);
        void sync();
      } catch {
        panel.querySelector("output").textContent = "Тохиргоог хадгалж чадсангүй.";
      }
    };
    panel.querySelector("[data-close]").onclick = () => panel.close();
    panel.onclose = () => {
      panel.remove();
      reloadIfSafe();
    };
    panel.showModal();
  }
  function attach() {
    try {
      const frame = root.document.getElementById("fr_trading"),
        doc = frame && frame.contentDocument,
        nav = doc && doc.querySelector("nav");
      if (nav && !nav.querySelector("[data-mm-mt5]")) {
        const button = doc.createElement("button");
        button.type = "button";
        button.dataset.mmMt5 = "";
        button.textContent = "MT5";
        button.onclick = open;
        nav.appendChild(button);
      }
      reloadIfSafe();
    } catch {
      /* Frame not ready or not same-origin. */
    }
  }
  root.setInterval(attach, 2000);
  root.setInterval(() => {
    void sync();
  }, 300000);
  attach();
})(typeof window !== "undefined" ? window : null);
