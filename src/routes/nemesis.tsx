import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { fetchChessComRecent, fetchLichessRecent, type RecentGame } from "@/lib/chess/apis";
import { Loader2, Skull, Swords, Target, TrendingDown } from "lucide-react";

export const Route = createFileRoute("/nemesis")({ component: NemesisPage });

type Rival = {
  username: string;
  games: number;
  losses: number;
  wins: number;
  draws: number;
  lossRate: number;
  lastResult: string;
  sample: RecentGame;
};

function NemesisPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<{ platform: string; external_username: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [rivals, setRivals] = useState<Rival[]>([]);
  const [me, setMe] = useState<string>("");

  useEffect(() => {
    if (!user) return;
    supabase.from("account_imports").select("platform, external_username").eq("user_id", user.id)
      .then(({ data }) => setAccounts(data || []));
  }, [user]);

  async function compute(acct: { platform: string; external_username: string }) {
    setLoading(true); setRivals([]); setMe(acct.external_username);
    try {
      const games = acct.platform === "lichess"
        ? await fetchLichessRecent(acct.external_username, 60)
        : await fetchChessComRecent(acct.external_username, 2);
      const me = acct.external_username.toLowerCase();
      const map = new Map<string, Rival>();
      for (const g of games) {
        const isWhite = g.white?.toLowerCase() === me;
        const isBlack = g.black?.toLowerCase() === me;
        const opp = (isWhite ? g.black : isBlack ? g.white : null);
        if (!opp || opp === "?") continue;
        const won = (g.result === "1-0" && isWhite) || (g.result === "0-1" && isBlack);
        const lost = (g.result === "0-1" && isWhite) || (g.result === "1-0" && isBlack);
        const draw = g.result === "1/2-1/2";
        const r = map.get(opp) || { username: opp, games: 0, wins: 0, losses: 0, draws: 0, lossRate: 0, lastResult: "", sample: g };
        r.games++;
        if (won) r.wins++; else if (lost) r.losses++; else if (draw) r.draws++;
        r.lossRate = Math.round((r.losses / r.games) * 100);
        r.lastResult = won ? "W" : lost ? "L" : "D";
        map.set(opp, r);
      }
      const list = [...map.values()]
        .filter(r => r.games >= 2 && r.losses >= 1)
        .sort((a, b) => (b.losses - a.losses) || (b.lossRate - a.lossRate))
        .slice(0, 10);
      setRivals(list);
    } finally { setLoading(false); }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Skull className="size-7 text-[var(--magenta)]" /> Nemesis</h1>
          <p className="text-muted-foreground mt-1">{lang==="id"?"Rival yang paling sering mengalahkan Anda — auto-deteksi dari riwayat akun.":"Rivals who beat you the most — auto-detected from your account history."}</p>
        </header>

        {!user && (
          <div className="glass p-6 text-center"><Link to="/auth" className="text-[var(--cyan)]">{lang==="id"?"Masuk untuk mulai":"Sign in to start"}</Link></div>
        )}
        {user && accounts.length === 0 && (
          <div className="glass p-6 text-center">
            <p className="text-muted-foreground mb-3">{lang==="id"?"Belum ada akun terhubung.":"No account connected yet."}</p>
            <Button asChild><Link to="/import">{lang==="id"?"Impor akun Chess.com / Lichess":"Import Chess.com / Lichess account"}</Link></Button>
          </div>
        )}
        {accounts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {accounts.map(a => (
              <Button key={a.external_username} size="sm" variant="outline" onClick={() => compute(a)}>
                <Target className="size-4" /> {a.platform} · @{a.external_username}
              </Button>
            ))}
          </div>
        )}

        {loading && <div className="text-center text-muted-foreground py-10"><Loader2 className="size-5 inline animate-spin" /> {lang==="id"?"Menganalisis matchup…":"Analyzing matchups…"}</div>}

        {!loading && rivals.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs text-muted-foreground">{lang==="id"?`Berdasarkan riwayat @${me}:`:`Based on @${me}'s history:`}</div>
            {rivals.map((r, i) => (
              <div key={r.username} className="glass p-4 flex flex-wrap items-center gap-4">
                <div className="text-2xl font-bold text-[var(--magenta)] font-mono w-8 text-center">#{i+1}</div>
                <div className="flex-1 min-w-[160px]">
                  <div className="font-bold text-lg">@{r.username}</div>
                  <div className="text-xs text-muted-foreground">{lang==="id"?`${r.games} game · ${r.losses} kalah, ${r.wins} menang, ${r.draws} remis`:`${r.games} games · ${r.losses}L ${r.wins}W ${r.draws}D`}</div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] uppercase text-muted-foreground tracking-widest">{lang==="id"?"Kekalahan":"Loss rate"}</div>
                  <div className="text-2xl font-bold font-mono text-red-400">{r.lossRate}%</div>
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/h2h" search={{ a: me, b: r.username } as any}><Swords className="size-3.5" /> H2H</Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/stalker" search={{ q: r.username } as any}><TrendingDown className="size-3.5" /> Stalk</Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && rivals.length === 0 && me && (
          <div className="glass p-6 text-center text-muted-foreground">{lang==="id"?"Belum ada rival yang menonjol — riwayat terlalu pendek atau lawan unik semua.":"No standout rival yet — history too short or all opponents are unique."}</div>
        )}
      </div>
    </AppShell>
  );
}
