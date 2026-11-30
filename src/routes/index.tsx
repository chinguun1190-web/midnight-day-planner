import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Check, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import authBg from "@/assets/auth-bg.jpg";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/app" });
  },
  head: () => ({
    meta: [
      { title: "Миний мөнгө — нэвтрэх, 1 сар үнэгүй" },
      { name: "description", content: "Бүртгүүлээд санхүү, өдрийн хуваарь, арилжааны тэмдэглэлээ 1 сар үнэгүй ашиглаарай." },
      { property: "og:title", content: "Миний мөнгө — 1 сар үнэгүй" },
      { property: "og:description", content: "Хувийн санхүү, өдрийн хуваарь, арилжааны тэмдэглэл — нэг дор." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const PERKS = [
  "Бүх боломж 30 хоног бүрэн нээлттэй",
  "Өөрөө бүтээдэг Ерөнхий самбар",
  "Өдрийн хуваарь ба төлөвлөгөө",
  "Арилжааны тэмдэглэл, тайлан",
  "Карт холбох шаардлагагүй",
];

const GOOGLE_SVG = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (password.length < 8) return setMsg("Нууц үг дор хаяж 8 тэмдэгт байх ёстой.");
    setBusy(true);
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email, password, options: { emailRedirectTo: window.location.origin },
      });
      setBusy(false);
      if (error) return setMsg(error.message);
      if (!data.session) return setMsg("Баталгаажуулах холбоосыг имэйл рүү тань илгээлээ. Имэйлээ шалгана уу.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg("Имэйл эсвэл нууц үг буруу, эсвэл бүртгэл баталгаажаагүй байна.");
    }
    navigate({ to: "/app" });
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) return setMsg("Google-ээр нэвтэрч чадсангүй.");
    if (r.redirected) return;
    navigate({ to: "/app" });
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 text-foreground">
      <img src={authBg} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-105 object-cover opacity-60 blur-[2px]" />
      <div className="absolute inset-0 bg-linear-to-br from-background/95 via-background/70 to-background/95" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,var(--background)_95%)]" />
      <div className="relative z-10 grid w-full max-w-5xl items-center gap-10 md:grid-cols-[1.1fr_1fr]">
        <section className="p-2 md:p-6">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/40 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur-md">
            <Gift className="h-3.5 w-3.5" />30 хоногийн үнэгүй эрх
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">Миний мөнгө</h1>
          <p className="mt-3 max-w-md text-base text-muted-foreground">Санхүү, өдрийн хуваарь, арилжааны тэмдэглэлээ нэг дор. Бүртгүүлэхэд ямар нэг нөхцөл шаардлагагүй.</p>
          <ul className="mt-8 space-y-3 text-sm">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border/60 bg-card/50 backdrop-blur-md"><Check className="h-3.5 w-3.5" /></span>{p}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-3xl border border-border/60 bg-card/55 p-8 shadow-2xl backdrop-blur-xl md:p-10">
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-border/60 bg-background/40 p-1 text-sm">
            {(["signup", "signin"] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setMode(m); setMsg(null); }}
                className={`rounded-lg py-2 font-medium transition-colors ${mode === m ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {m === "signup" ? "Бүртгүүлэх" : "Нэвтрэх"}
              </button>
            ))}
          </div>
          <h2 className="text-2xl font-semibold">{mode === "signup" ? "Бүртгэл үүсгэх" : "Тавтай морил"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{mode === "signup" ? "1 минутын дотор эхлээрэй." : "Бүртгэлээрээ нэвтэрнэ үү."}</p>
          <Button type="button" variant="outline" onClick={google} className="mt-6 h-11 w-full gap-2.5 bg-background/40">
            {GOOGLE_SVG}Google-ээр үргэлжлүүлэх
          </Button>
          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />эсвэл<span className="h-px flex-1 bg-border" /></div>
          <form onSubmit={submit} className="space-y-3">
            <Input type="email" required autoComplete="email" placeholder="Имэйл" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 bg-background/40" />
            <Input type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="Нууц үг (8+ тэмдэгт)" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 bg-background/40" />
            <Button type="submit" disabled={busy} className="h-11 w-full">{mode === "signup" ? "Бүртгүүлж 1 сар үнэгүй авах" : "Нэвтрэх"}</Button>
          </form>
          {msg && <p className="mt-3 text-sm text-muted-foreground">{msg}</p>}
        </section>
      </div>
    </main>
  );
}
