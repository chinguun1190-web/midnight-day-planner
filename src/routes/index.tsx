import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useServerFn } from "@tanstack/react-start";
import { getMembership, listMembers, updateMembership } from "@/lib/membership.functions";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Миний мөнгө — санхүү, хуваарь, арилжаа" },
      { name: "description", content: "Бүртгүүлээд санхүү, өдрийн хуваарь, арилжааны тэмдэглэлээ 1 сар үнэгүй ашиглаарай." },
      { property: "og:title", content: "Миний мөнгө — 1 сар үнэгүй" },
      { property: "og:description", content: "Хувийн санхүү, өдрийн хуваарь, арилжааны тэмдэглэл — нэг дор." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AppPage,
});

type Res = { error?: string; confirm?: boolean };
type Membership = Awaited<ReturnType<typeof getMembership>>;
type FrameWin = Window & {
  __mmSync?: (email: string | null) => void;
  __mmMembershipSync?: (membership: Membership | null) => void;
};
declare global {
  interface Window {
    __mmMembership?: {
      get: () => Promise<Membership>;
      list: (data: { search: string; page: number }) => ReturnType<typeof listMembers>;
      update: (data: { userId: string; plan: "free" | "pro"; trialEndsAt: string; expiresAt: string | null }) => ReturnType<typeof updateMembership>;
    };
    __mmAuth?: {
      signIn: (e: string, p: string) => Promise<Res>;
      signUp: (e: string, p: string) => Promise<Res>;
      google: () => Promise<Res>;
      reset: (e: string) => Promise<Res>;
      signOut: () => Promise<void>;
    };
  }
}

function mn(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Имэйл эсвэл нууц үг буруу байна.";
  if (m.includes("not confirmed")) return "Имэйлээ баталгаажуулаагүй байна. Ирсэн холбоос дээр дарна уу.";
  if (m.includes("already registered")) return "Энэ имэйлээр бүртгэл аль хэдийн үүссэн байна. Нэвтэрнэ үү.";
  if (m.includes("pwned") || m.includes("weak") || m.includes("compromised")) return "Энэ нууц үг хэт сул эсвэл алдагдсан байна. Өөр нууц үг сонгоно уу.";
  if (m.includes("rate") || m.includes("too many")) return "Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу.";
  return "Алдаа гарлаа. Дахин оролдоно уу.";
}

function AppPage() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [membership, setMembership] = useState<Membership | null>(null);
  const getPlan = useServerFn(getMembership);
  const getMembers = useServerFn(listMembers);
  const saveMembership = useServerFn(updateMembership);

  useEffect(() => {
    window.__mmMembership = {
      get: () => getPlan(),
      // Iframe objects have different prototypes; normalize them before Seroval serializes.
      list: (data) => getMembers({ data: { search: String(data.search), page: Number(data.page) } }),
      update: async (data) => {
        const result = await saveMembership({ data: {
          userId: String(data.userId), plan: data.plan,
          trialEndsAt: String(data.trialEndsAt),
          expiresAt: data.expiresAt === null ? null : String(data.expiresAt),
        } });
        const next = await getPlan();
        setMembership(next);
        (frame.current?.contentWindow as FrameWin | null)?.__mmMembershipSync?.(next);
        return result;
      },
    };
    return () => { delete window.__mmMembership; };
  }, [getPlan, getMembers, saveMembership]);

  useEffect(() => {
    window.__mmAuth = {
      async signIn(e, p) {
        const { error } = await supabase.auth.signInWithPassword({ email: e, password: p });
        return error ? { error: mn(error.message) } : {};
      },
      async signUp(e, p) {
        const { data, error } = await supabase.auth.signUp({ email: e, password: p, options: { emailRedirectTo: window.location.origin } });
        if (error) return { error: mn(error.message) };
        return { confirm: !data.session };
      },
      async google() {
        const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
        return r.error ? { error: "Google-ээр нэвтэрч чадсангүй." } : {};
      },
      async reset(e) {
        const { error } = await supabase.auth.resetPasswordForEmail(e, { redirectTo: window.location.origin });
        return error ? { error: mn(error.message) } : {};
      },
      async signOut() {
        await supabase.auth.signOut();
      },
    };
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setEmail(session?.user.email ?? null));
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    return () => {
      sub.subscription.unsubscribe();
      delete window.__mmAuth;
    };
  }, []);

  useEffect(() => {
    if (!loaded || email === undefined) return;
    (frame.current?.contentWindow as FrameWin | null)?.__mmSync?.(email);
    setMembership(null);
    (frame.current?.contentWindow as FrameWin | null)?.__mmMembershipSync?.(null);
    if (!email) return;
    let active = true;
    getPlan().then((next) => {
      if (!active) return;
      setMembership(next);
      (frame.current?.contentWindow as FrameWin | null)?.__mmMembershipSync?.(next);
    }).catch(() => { if (active) setMembership(null); });
    return () => { active = false; };
  }, [loaded, email, getPlan]);

  return (
    <div className="relative h-screen w-screen bg-background">
      <iframe ref={frame} onLoad={() => setLoaded(true)} src="/minii-mungu.html" title="Миний мөнгө" className="block h-full w-full border-0" />
      {email && membership !== null && (
        <div className="pointer-events-none fixed bottom-3 right-3 rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
          {membership.status === "active" ? "Pro" : membership.status === "trial" ? "Үнэгүй эрх" : "Free"}
          {membership.daysLeft > 0 ? `: ${membership.daysLeft} хоног` : ""}
        </div>
      )}
    </div>
  );
}
