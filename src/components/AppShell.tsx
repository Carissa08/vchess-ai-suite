import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useI18n, type Lang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { usePremium, tierBadge } from "@/lib/premium";
import { Button } from "@/components/ui/button";
import { LogIn, LogOut, User2, Sparkles, Crown, Bell, ShieldCheck } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/analyze", key: "nav_analyze" as const },
  { to: "/match", key: "nav_match" as const },
  { to: "/puzzles", key: "nav_puzzles" as const },
  { to: "/study", key: "nav_study" as const },
  { to: "/h2h", key: "nav_h2h" as const },
  { to: "/nemesis", key: "nav_nemesis" as const },
  { to: "/insights", key: "nav_insights" as const },
  { to: "/coach", key: "nav_coach" as const },
  { to: "/stalker", key: "nav_stalker" as const },
  { to: "/social", key: "nav_social" as const },
  { to: "/friends", key: "nav_friends" as const },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const { user, signOut } = useAuth();
  const { tier, isAdmin } = usePremium();
  const nav = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) { setUnread(0); return; }
    let active = true;
    const load = () => supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("read", false)
      .then(({ count }) => { if (active) setUnread(count ?? 0); });
    load();
    const ch = supabase.channel("notif-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, load).subscribe();
    return () => { active = false; supabase.removeChannel(ch); };
  }, [user]);

  const badge = tierBadge(tier);


  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 backdrop-blur-xl bg-background/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="relative w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--cyan)] via-[var(--violet)] to-[var(--magenta)] grid place-items-center font-bold text-background animate-pulse-ring">
              V
            </div>
            <span className="font-display text-lg font-bold tracking-tight">
              Vchess<span className="text-gradient">AI</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
                  pathname.startsWith(n.to)
                    ? "text-foreground bg-secondary/60"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/40"
                }`}
              >
                {t(n.key)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-full border border-border bg-secondary/40 p-0.5 text-xs font-mono">
              {(["id", "en"] as Lang[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-2.5 py-1 rounded-full transition-colors ${
                    lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            {user ? (
              <>
                <button onClick={() => nav({ to: "/premium" })}
                  className={`hidden sm:inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border border-border bg-secondary/40 hover:bg-secondary/60 ${badge.color}`}
                  title={`Premium ${badge.label}`}>
                  <span>{badge.icon}</span><span className="font-mono uppercase">{badge.label}</span>
                </button>
                {tier === "free" && (
                  <Button variant="outline" size="sm" onClick={() => nav({ to: "/premium" })} className="hidden md:inline-flex gap-1">
                    <Crown className="size-4 text-[var(--amber,#fbbf24)]" /> Upgrade
                  </Button>
                )}
                {isAdmin && (
                  <Button variant="ghost" size="icon" onClick={() => nav({ to: "/admin" })} title="Admin">
                    <ShieldCheck className="size-4 text-primary" />
                  </Button>
                )}
                <button onClick={() => nav({ to: "/notifications" })}
                  className="relative inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-secondary/40" title="Notifikasi">
                  <Bell className="size-4" />
                  {unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] text-[10px] rounded-full bg-[var(--magenta)] text-background grid place-items-center px-1">{unread > 9 ? "9+" : unread}</span>}
                </button>
                <Button variant="ghost" size="sm" onClick={() => nav({ to: "/profile" })}>
                  <User2 className="size-4" /> {t("nav_profile")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => signOut()}>
                  <LogOut className="size-4" />
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => nav({ to: "/auth" })} className="gap-1">
                <LogIn className="size-4" /> {t("nav_signin")}
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border/60 mt-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Sparkles className="size-3.5 text-[var(--cyan)]" />
            <span>VchessAI — Next Generation AI Chess Platform</span>
          </div>
          <div className="font-mono">© {new Date().getFullYear()} VchessAI</div>
        </div>
      </footer>
    </div>
  );
}
