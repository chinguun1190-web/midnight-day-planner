import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getMembership, listMembers, updateMembership } from "@/lib/membership.functions";
import { syncMt5 } from "@/lib/mt5.functions";
import { coupleAction } from "@/lib/couple.functions";
import { sonakoAction } from "@/lib/sonako.functions";
import { registerAccount, notifyNewAccount } from "@/lib/registration.functions";
// import { MimiAssistant } from "@/components/mimi/MimiAssistant"; // Temporarily disabled
import { startCloudSync } from "@/lib/cloud-sync";
import type { FinanceContext } from "@/lib/mimi/types";

type Res = { error?: string; confirm?: boolean };
type Membership = Awaited<ReturnType<typeof getMembership>>;
type Account = { email: string | null; confirmed: boolean; pending: string; hasPassword: boolean };
type FrameWin = Window & {
  __mmRecover?: () => void;
  __mmSync?: (email: string | null) => void;
  __mmMembershipSync?: (membership: Membership | null) => void;
  __mmAiContext?: () => Promise<unknown>;
};
declare global {
  interface Window {
    __mmSonako?: {
      action: (action: string, outfit?: string) => ReturnType<typeof sonakoAction>;
      conversation: (action: 'new' | 'select' | 'threads' | 'messages' | 'chat' | 'delete', input?: { threadId?: string; offset?: number }) => ReturnType<typeof sonakoAction>;
      thresholds: (values: number[]) => ReturnType<typeof sonakoAction>;
      send: (threadId: string, text: string, context: unknown, onDelta: (delta: string) => void, onRecords?: (records: unknown[]) => unknown) => Promise<string>;
    };
    __mmCouple?: (action: string, input?: Record<string, unknown>) => ReturnType<typeof coupleAction>;
    __mmMembership?: {
      get: () => Promise<Membership>;
      list: (data: { search: string; page: number }) => ReturnType<typeof listMembers>;
      update: (data: {
        userId: string;
        plan: "free" | "pro";
        trialEndsAt: string;
        expiresAt: string | null;
      }) => ReturnType<typeof updateMembership>;
    };
    __mmMt5?: {
      sync: (data: {
        accountId: string;
        token: string;
        region: string;
        startTime?: string;
      }) => ReturnType<typeof syncMt5>;
    };
    __mmAuth?: {
      signIn: (e: string, p: string) => Promise<Res>;
      signUp: (e: string, p: string, name?: string, trap?: string) => Promise<Res>;
      google: () => Promise<Res>;
      reset: (e: string) => Promise<Res>;
      signOut: () => Promise<void>;
      account: () => Promise<Account>;
      changeEmail: (e: string) => Promise<Res>;
      changePassword: (current: string, next: string, recovery: boolean) => Promise<Res>;
    };
  }
}

function mn(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Имэйл эсвэл нууц үг буруу байна.";
  if (m.includes("not confirmed"))
    return "Имэйлээ баталгаажуулаагүй байна. Ирсэн холбоос дээр дарна уу.";
  if (m.includes("different from the old") || m.includes("same password"))
    return "Шинэ нууц үг хуучнаасаа өөр байх ёстой.";
  if (m.includes("already been registered") || m.includes("email_exists"))
    return "Энэ имэйл өөр бүртгэлд ашиглагдаж байна.";
  if (m.includes("already registered"))
    return "Энэ имэйлээр бүртгэл аль хэдийн үүссэн байна. Нэвтэрнэ үү.";
  if (m.includes("pwned") || m.includes("weak") || m.includes("compromised"))
    return "Энэ нууц үг хэт сул эсвэл алдагдсан байна. Өөр нууц үг сонгоно уу.";
  if (m.includes("internal server") || m.includes("unexpected_failure"))
    return "Бүртгэлийн үйлчилгээ түр алдаатай байна. Өөрчлөлт хадгалагдаагүй. Дахин оролдоно уу.";
  if (m.includes("current password"))
    return "Одоогийн нууц үг буруу байна.";
  if (m.includes("rate") || m.includes("too many"))
    return "Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу.";
  return "Алдаа гарлаа. Дахин оролдоно уу.";
}

// Captured before the auth client consumes the link, so a late listener still knows.
const recoveryAtLoad =
  typeof window !== "undefined" && /type=recovery/.test(window.location.hash);

export function MpFinancePage({ threadId }: { threadId?: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [recovery, setRecovery] = useState(recoveryAtLoad);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [financeContext, setFinanceContext] = useState<unknown>(null);
  const getPlan = useServerFn(getMembership);
  const getMembers = useServerFn(listMembers);
  const saveMembership = useServerFn(updateMembership);
  const runMt5Sync = useServerFn(syncMt5);
  const runCouple = useServerFn(coupleAction);
  const runSonako = useServerFn(sonakoAction);
  useEffect(() => {
    window.__mmSonako = {
      action: (action, outfit) => runSonako({ data: JSON.parse(JSON.stringify({ action, ...(outfit ? { outfit } : {}) })) }),
      conversation: (action, input = {}) => runSonako({ data: { action, ...JSON.parse(JSON.stringify(input)) } }),
      thresholds: (values) => runSonako({ data: { action: "thresholds", thresholds: [values[0] ?? 5, values[1] ?? 10, values[2] ?? 20] } }),
      send: async (threadId, text, context, onDelta, onRecords) => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) throw new Error("Эхлээд нэвтэрнэ үү.");
        const response = await fetch("/api/ai/chat", {
          method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
          body: JSON.stringify({ threadId, clientId: crypto.randomUUID(), message: text, financeContext: context, persona: "sonako" }),
        });
        if (!response.ok || !response.body) {
          const error = await response.json().catch(() => null) as { error?: string } | null;
          throw new Error(error?.error ?? "Sonako хариулж чадсангүй.");
        }
        const reader = response.body.getReader(), decoder = new TextDecoder();
        let buffer = "", full = "", completed = false, records: unknown[] = [];
        const consume = (line: string) => {
          if (!line.trim()) return;
          const event = JSON.parse(line) as { type: string; delta?: string; error?: string; records?: unknown[] };
          if (event.type === "records" && Array.isArray(event.records)) records = event.records;
          if (event.type === "error") throw new Error(event.error ?? "Хариулт хадгалагдсангүй.");
          if (event.type === "done") completed = true;
          if (event.type === "text-delta" && event.delta) { full += event.delta; onDelta(event.delta); }
        };
        try {
          while (true) {
            const chunk = await reader.read(); if (chunk.done) break;
            buffer += decoder.decode(chunk.value, { stream: true });
            const lines = buffer.split("\n"); buffer = lines.pop() ?? ""; lines.forEach(consume);
          }
          buffer += decoder.decode(); consume(buffer);
          if (!completed) throw new Error("Хариулт бүрэн дуусаагүй, хадгалагдаагүй байж болно.");
          if (records.length && onRecords) await onRecords(records);
          return full;
        } finally { reader.releaseLock(); }
      },
    };
    return () => { delete window.__mmSonako; };
  }, [runSonako]);
  const register = useServerFn(registerAccount);
  const notifyRegistration = useServerFn(notifyNewAccount);
  useEffect(() => {
    window.__mmCouple = (action, input = {}) =>
      runCouple({ data: { action, input: JSON.parse(JSON.stringify(input)) } as Parameters<typeof runCouple>[0]["data"] });
    return () => { delete window.__mmCouple; };
  }, [runCouple]);
  const navigate = useNavigate();

  useEffect(() => {
    window.__mmMt5 = {
      sync: (data) =>
        runMt5Sync({
          data: {
            accountId: String(data.accountId),
            token: String(data.token),
            region: String(data.region),
            ...(data.startTime ? { startTime: String(data.startTime) } : {}),
          },
        }),
    };
    return () => {
      delete window.__mmMt5;
    };
  }, [runMt5Sync]);

  useEffect(() => {
    window.__mmMembership = {
      get: () => getPlan(),
      list: (data) =>
        getMembers({ data: { search: String(data.search), page: Number(data.page) } }),
      update: async (data) => {
        const result = await saveMembership({
          data: {
            userId: String(data.userId),
            plan: data.plan,
            trialEndsAt: String(data.trialEndsAt),
            expiresAt: data.expiresAt === null ? null : String(data.expiresAt),
          },
        });
        const next = await getPlan();
        setMembership(next);
        (frame.current?.contentWindow as FrameWin | null)?.__mmMembershipSync?.(next);
        return result;
      },
    };
    return () => {
      delete window.__mmMembership;
    };
  }, [getPlan, getMembers, saveMembership]);

  useEffect(() => {
    window.__mmAuth = {
      async signIn(e, p) {
        const { error } = await supabase.auth.signInWithPassword({ email: e, password: p });
        return error ? { error: mn(error.message) } : {};
      },
      async signUp(e, p, name = "", trap = "") {
        try {
          const result = await register({ data: { email: String(e), password: String(p), name: String(name), trap: String(trap) } });
          if (result.error) return { error: mn(result.error) };
          if (result.session) {
            const { error } = await supabase.auth.setSession(result.session);
            if (error) return { error: mn(error.message) };
          }
          return { confirm: result.confirm };
        } catch {
          return { error: "Бүртгүүлж чадсангүй. Холболтоо шалгаад дахин оролдоно уу." };
        }
      },
      async google() {
        const r = await lovable.auth.signInWithOAuth("google", {
          redirect_uri: window.location.origin,
        });
        return r.error ? { error: "Google-ээр нэвтэрч чадсангүй." } : {};
      },
      async reset(e) {
        const { error } = await supabase.auth.resetPasswordForEmail(e, {
          redirectTo: window.location.origin,
        });
        return error ? { error: mn(error.message) } : {};
      },
      async signOut() {
        await supabase.auth.signOut();
      },
      async account() {
        const { data } = await supabase.auth.getUser();
        const u = data.user;
        return {
          email: u?.email ?? null,
          confirmed: Boolean(u?.email_confirmed_at),
          pending: u?.new_email ?? "",
          hasPassword: Boolean(u?.identities?.some((i) => i.provider === "email")),
        };
      },
      async changeEmail(e) {
        const { error } = await supabase.auth.updateUser(
          { email: String(e) },
          { emailRedirectTo: window.location.origin },
        );
        return error ? { error: mn(error.message) } : {};
      },
      async changePassword(current, next, isRecovery) {
        const { data } = await supabase.auth.getUser();
        const u = data.user;
        if (!u?.email) return { error: "Эхлээд нэвтэрнэ үү." };
        const hasPassword = Boolean(u.identities?.some((i) => i.provider === "email"));
        if (hasPassword && !isRecovery) {
          const check = await supabase.auth.signInWithPassword({
            email: u.email,
            password: String(current),
          });
          if (check.error)
            return {
              error: check.error.message.toLowerCase().includes("invalid login")
                ? "Одоогийн нууц үг буруу байна."
                : mn(check.error.message),
            };
        }
        const { error } = await supabase.auth.updateUser({
          password: String(next),
          ...(!isRecovery && hasPassword ? { current_password: String(current) } : {}),
        });
        return error ? { error: mn(error.message) } : {};
      },
    };
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      setEmail(session?.user.email ?? null);
    });
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    return () => {
      sub.subscription.unsubscribe();
      delete window.__mmAuth;
    };
  }, [register]);

  useEffect(() => {
    if (!loaded || email === undefined) return;
    let active = true,
      attempts = 0;
    const syncSession = () => {
      const target = frame.current?.contentWindow as FrameWin | null;
      if (!target?.__mmSync) return false;
      target.__mmSync(email);
      return true;
    };
    syncSession();
    const retry = window.setInterval(() => {
      attempts += 1;
      if (syncSession() || attempts >= 20) window.clearInterval(retry);
    }, 100);
    setMembership(null);
    (frame.current?.contentWindow as FrameWin | null)?.__mmMembershipSync?.(null);
    if (!email)
      return () => {
        active = false;
        window.clearInterval(retry);
      };
    getPlan()
      .then((next) => {
        if (!active) return;
        setMembership(next);
        (frame.current?.contentWindow as FrameWin | null)?.__mmMembershipSync?.(next);
      })
      .catch(() => {
        if (active) setMembership(null);
      });
    return () => {
      active = false;
      window.clearInterval(retry);
    };
  }, [loaded, email, getPlan]);

  useEffect(() => {
    if (!loaded || !recovery || !email) return;
    let attempts = 0;
    const open = () => {
      const target = frame.current?.contentWindow as FrameWin | null;
      if (!target?.__mmRecover) return false;
      target.__mmRecover();
      setRecovery(false);
      return true;
    };
    if (open()) return;
    const retry = window.setInterval(() => {
      attempts += 1;
      if (open() || attempts >= 20) window.clearInterval(retry);
    }, 150);
    return () => window.clearInterval(retry);
  }, [loaded, recovery, email]);

  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    if (userId) void notifyRegistration().catch(() => {});
  }, [userId, notifyRegistration]);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setUserId(s?.user.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!userId) return;
    return startCloudSync(userId, () => {
      const f = frame.current;
      if (!f) return;
      try {
        f.contentWindow?.location.reload();
      } catch {
        f.src = f.src;
      }
    });
  }, [userId]);

  const readContext = useCallback(async (): Promise<FinanceContext | null> => {
    const read = (frame.current?.contentWindow as FrameWin | null)?.__mmAiContext;
    if (!read) return null;
    const value = await read();
    return JSON.parse(JSON.stringify(value)) as FinanceContext | null;
  }, []);

  // vPet-ийн санхүүгийн контекстг шийдэх
  useEffect(() => {
    if (!email || !loaded) return;
    let active = true;
    const fetchContext = async () => {
      const ctx = await readContext();
      if (active) setFinanceContext(ctx);
    };
    fetchContext();
    const interval = window.setInterval(fetchContext, 30000); // 30 секунд бүр
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [email, loaded, readContext]);

  const handleOpenChat = useCallback(() => {
    navigate({ to: "/chat/new" });
  }, [navigate]);

  return (
    <div className="relative h-dvh w-full bg-background">
      <iframe
        ref={frame}
        onLoad={() => setLoaded(true)}
        src="/minii-mungu.html"
        title="Миний мөнгө"
        className="block h-full w-full border-0"
      />
      {email && membership !== null && (
        <div className="pointer-events-none fixed bottom-3 right-3 rounded-full border border-border bg-card/90 px-3 py-1.5 text-muted-foreground text-xs backdrop-blur">
          {membership.status === "active"
            ? "Pro"
            : membership.status === "trial"
              ? "Үнэгүй эрх"
              : "Free"}
          {membership.daysLeft > 0 ? `: ${membership.daysLeft} хоног` : ""}
        </div>
      )}
      {email && (/* <MimiAssistant financeContext={financeContext as FinanceContext} readContext={readContext} onOpenFullChat={handleOpenChat} /> */ null)}
    </div>
  );
}
