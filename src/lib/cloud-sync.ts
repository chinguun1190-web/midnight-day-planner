import { supabase } from "@/integrations/supabase/client";

// Mirrors the offline app's browser data (localStorage + trading IndexedDB) to the user's account.
type Snapshot = { ls: Record<string, string>; idb: Record<string, unknown> };
const MARK = "mm-sync-at:";

export function syncableKey(k: string): boolean {
  return !(
    k.startsWith("sb-") ||
    k.includes("auth-token") ||
    k.startsWith("mm-mt5-token") ||
    k.startsWith(MARK) ||
    k.startsWith("lovable")
  );
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function tradingDbs(): Promise<string[]> {
  try {
    const list = await indexedDB.databases();
    return list.map((d) => d.name ?? "").filter((n) => n.startsWith("my-trading-journal-"));
  } catch {
    return [];
  }
}
function openDb(name: string): Promise<IDBDatabase> {
  const r = indexedDB.open(name, 1);
  r.onupgradeneeded = () => {
    if (!r.result.objectStoreNames.contains("state")) r.result.createObjectStore("state");
  };
  return req(r);
}

export async function collect(): Promise<Snapshot> {
  const ls: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && syncableKey(k)) ls[k] = localStorage.getItem(k) ?? "";
  }
  const idb: Record<string, unknown> = {};
  for (const name of await tradingDbs()) {
    try {
      const db = await openDb(name);
      const v = await req(db.transaction("state").objectStore("state").get("journal"));
      db.close();
      if (v) idb[name] = v;
    } catch {
      /* skip unreadable db */
    }
  }
  return { ls, idb };
}

async function apply(s: Snapshot) {
  for (const [k, v] of Object.entries(s.ls ?? {})) if (syncableKey(k)) localStorage.setItem(k, v);
  for (const [name, v] of Object.entries(s.idb ?? {})) {
    try {
      const db = await openDb(name);
      const tx = db.transaction("state", "readwrite");
      tx.objectStore("state").put(v, "journal");
      await new Promise((ok) => (tx.oncomplete = ok));
      db.close();
    } catch {
      /* ignore */
    }
  }
}

/** Starts syncing for a signed-in user. Calls onRestored when cloud data replaced local data. */
export function startCloudSync(userId: string, onRestored: () => void): () => void {
  let stopped = false,
    last = "",
    busy = false,
    ready = false; // nothing is uploaded until the account's saved copy has been checked
  const markKey = MARK + userId;

  const push = async () => {
    if (stopped || busy || !ready) return;
    busy = true;
    try {
      const snap = await collect();
      const raw = JSON.stringify(snap);
      if (raw !== last) {
        const at = new Date().toISOString();
        const { error } = await supabase
          .from("user_snapshots")
          .upsert({ user_id: userId, data: snap as never, updated_at: at });
        if (!error) {
          last = raw;
          localStorage.setItem(markKey, at);
        }
      }
    } finally {
      busy = false;
    }
  };

  const start = async () => {
    const { data, error } = await supabase
      .from("user_snapshots")
      .select("data, updated_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (stopped) return;
    if (error) {
      // Could not read the saved copy: retry instead of overwriting it with this browser's data.
      window.setTimeout(() => void start(), 5000);
      return;
    }
    const mark = localStorage.getItem(markKey);
    if (data && (!mark || new Date(data.updated_at) > new Date(mark))) {
      await apply(data.data as unknown as Snapshot);
      localStorage.setItem(markKey, data.updated_at);
      last = JSON.stringify(await collect());
      ready = true;
      onRestored();
    } else {
      ready = true;
      await push();
    }
  };
  void start();

  const t = window.setInterval(push, 8000);
  const onHide = () => {
    if (document.visibilityState === "hidden") void push();
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", push);
  return () => {
    void push();
    stopped = true;
    window.clearInterval(t);
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", push);
  };
}
