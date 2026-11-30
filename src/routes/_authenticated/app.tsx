import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({
    meta: [
      { title: "Миний мөнгө — самбар" },
      { name: "description", content: "Таны хувийн санхүү, төлөвлөгөө, арилжааны самбар." },
      { property: "og:title", content: "Миний мөнгө — самбар" },
      { property: "og:description", content: "Таны хувийн санхүү, төлөвлөгөө, арилжааны самбар." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AppPage,
});

function AppPage() {
  const navigate = useNavigate();
  const { user } = Route.useRouteContext();
  const { data: profile } = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("trial_ends_at").eq("id", user.id).maybeSingle();
      return data;
    },
  });
  const daysLeft = profile
    ? Math.max(0, Math.ceil((new Date(profile.trial_ends_at).getTime() - Date.now()) / 86400000))
    : null;

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <div className="relative h-screen w-screen bg-background">
      <iframe src="/minii-mungu.html" title="Миний мөнгө" className="block h-full w-full border-0" />
      <div className="fixed bottom-3 right-3 flex items-center gap-2 rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
        {daysLeft !== null && <span>Үнэгүй эрх: {daysLeft} хоног</span>}
        <button onClick={signOut} aria-label="Гарах" className="rounded-full p-1 hover:text-foreground">
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
