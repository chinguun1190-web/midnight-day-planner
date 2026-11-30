import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Check, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
    <main className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <div className="grid w-full max-w-4xl gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-8">
          <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-secondary"><Gift className="h-5 w-5" /></div>
          <h1 className="text-2xl font-semibold">1 сар үнэгүй эрх бэлэглэнэ</h1>
          <p className="mt-2 text-sm text-muted-foreground">Бүртгүүлэхэд ямар нэг нөхцөл шаардлагагүй.</p>
          <ul className="mt-6 space-y-3 text-sm">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-2"><Check className="h-4 w-4 text-muted-foreground" />{p}</li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-border bg-card p-8">
          <h2 className="text-xl font-semibold">{mode === "signup" ? "Бүртгүүлэх" : "Нэвтрэх"}</h2>
          <Button type="button" variant="outline" onClick={google} className="mt-6 w-full gap-2.5">
            {GOOGLE_SVG}Google-ээр үргэлжлүүлэх
          </Button>
          <div className="my-4 text-center text-xs text-muted-foreground">эсвэл</div>
          <form onSubmit={submit} className="space-y-3">
            <Input type="email" required autoComplete="email" placeholder="Имэйл" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder="Нууц үг (8+ тэмдэгт)" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button type="submit" disabled={busy} className="w-full">{mode === "signup" ? "Бүртгүүлж 1 сар үнэгүй авах" : "Нэвтрэх"}</Button>
          </form>
          {msg && <p className="mt-3 text-sm text-muted-foreground">{msg}</p>}
          <button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setMsg(null); }} className="mt-4 text-sm text-muted-foreground underline">
            {mode === "signup" ? "Бүртгэлтэй юу? Нэвтрэх" : "Бүртгэлгүй юу? Бүртгүүлэх"}
          </button>
        </section>
      </div>
    </main>
  );
}
