import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { fetchChessComRecent, fetchLichessRecent, type RecentGame } from "@/lib/chess/apis";
import { computeInsights, type Insights } from "@/lib/chess/insights";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { Activity, BookOpen, Clock as ClockIcon, Flame, Loader2, TrendingUp, Download } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/insights")({ component: InsightsPage });

function InsightsPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const [platform, setPlatform] = useState<"chesscom"|"lichess">("lichess");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [games, setGames] = useState<RecentGame[]>([]);
  const [insights, setInsights] = useState<Insights | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("account_imports").select("platform, external_username").eq("user_id", user.id).limit(1).maybeSingle()
      .then(({ data }) => {
        if (data?.external_username) {
          setPlatform((data.platform === "lichess" ? "lichess" : "chesscom") as any);
          setUsername(data.external_username);
        }
      });
  }, [user]);

  async function go() {
    if (!username) return;
    setLoading(true);
    try {
      const fn = platform === "chesscom" ? fetchChessComRecent : fetchLichessRecent;
      const g = await fn(username, 2);
      if (g.length === 0) toast.error(lang==="id"?"Tidak ada game ditemukan":"No games found");
      setGames(g);
      setInsights(computeInsights(g, username));
    } catch (e: any) { toast.error(e?.message || "Failed"); }
    finally { setLoading(false); }
  }

  const tcData = insights ? Object.entries(insights.byTimeClass).map(([k, v]) => ({
    name: k, games: v.games, win: v.wins, loss: v.losses, draw: v.draws,
  })) : [];

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Activity className="size-7 text-[var(--cyan)]" /> Chess Insights</h1>
          <p className="text-muted-foreground mt-1">{lang==="id"?"Statistik gaya bermain ala Lichess Insights: win-rate per kontrol waktu, repertoire, manajemen waktu, dan kebiasaan taktis.":"Lichess-style insights: win-rate per time control, opening repertoire, time management, tactical tendencies."}</p>
        </header>

        <div className="glass p-5 flex flex-wrap items-end gap-3">
          <select value={platform} onChange={(e) => setPlatform(e.target.value as any)} className="bg-input/40 border border-border rounded px-2 py-1.5 text-sm">
            <option value="lichess">Lichess</option>
            <option value="chesscom">Chess.com</option>
          </select>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" className="bg-input/40 flex-1 min-w-[180px]" />
          <Button onClick={go} disabled={loading} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
            {loading ? <><Loader2 className="size-4 animate-spin" /> {lang==="id"?"Memuat…":"Loading…"}</> : (lang==="id"?"Analisis":"Analyze")}
          </Button>
        </div>
        {!username && (
          <div className="glass p-4 text-sm flex items-center justify-between gap-3 flex-wrap border border-[var(--cyan)]/30">
            <span className="text-muted-foreground">{lang==="id"?"Belum ada akun tersambung. Sambungkan Lichess/Chess.com untuk dashboard lengkap.":"No connected account. Connect Lichess/Chess.com for the full dashboard."}</span>
            <Link to="/import" className="text-[var(--cyan)] text-sm"><Download className="size-3.5 inline" /> {lang==="id"?"Impor akun →":"Import account →"}</Link>
          </div>
        )}

        {insights && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Games" value={`${insights.totalGames}`} icon={Activity} />
              <Stat label={lang==="id"?"Win Rate":"Win Rate"} value={`${insights.winRate}%`} icon={TrendingUp} color="cyan" />
              <Stat label="Tilt Index" value={`${insights.tilt}`} icon={Flame} color="magenta" hint={lang==="id"?"makin kecil makin tenang":"lower = calmer"} />
              <Stat label={lang==="id"?"Konsistensi":"Consistency"} value={`${insights.consistency}`} icon={Activity} color="violet" />
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              <div className="glass p-5">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1"><ClockIcon className="size-3" /> {lang==="id"?"Per Kontrol Waktu":"Per Time Control"}</div>
                <div className="h-64">
                  <ResponsiveContainer>
                    <BarChart data={tcData}>
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                      <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                      <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                      <Bar dataKey="win" stackId="a" fill="hsl(160 70% 45%)" />
                      <Bar dataKey="draw" stackId="a" fill="hsl(220 10% 50%)" />
                      <Bar dataKey="loss" stackId="a" fill="hsl(0 70% 55%)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="glass p-5 space-y-3">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1"><BookOpen className="size-3" /> {lang==="id"?"Repertoire Pembukaan":"Opening Repertoire"}</div>
                <div>
                  <div className="text-xs font-bold mb-1">{lang==="id"?"Putih":"White"}</div>
                  <RepBars list={insights.whiteRepertoire} />
                </div>
                <div>
                  <div className="text-xs font-bold mb-1">{lang==="id"?"Hitam":"Black"}</div>
                  <RepBars list={insights.blackRepertoire} />
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-3">
              <Stat label={lang==="id"?"Rata-rata Langkah":"Avg Move Count"} value={`${insights.avgMoves}`} />
              <Stat label={lang==="id"?"Game Pendek (<25)":"Short Games (<25)"} value={`${insights.shortGameRate}%`} hint={lang==="id"?"indikator taktis":"tactical indicator"} />
              <Stat label={lang==="id"?"Game Panjang (>60)":"Long Games (>60)"} value={`${insights.longGameRate}%`} hint={lang==="id"?"grinder endgame":"endgame grinder"} />
            </div>

            <div className="glass p-5">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{lang==="id"?"Lawan Tersering":"Most Frequent Opponents"}</div>
              <div className="flex flex-wrap gap-2 text-xs">
                {insights.oppCommon.map(o => (
                  <div key={o.name} className="px-3 py-1 rounded-full border border-border bg-secondary/40 font-mono">{o.name} · {o.games}</div>
                ))}
                {insights.oppCommon.length === 0 && <div className="text-muted-foreground">—</div>}
              </div>
            </div>

            <div className="text-xs text-muted-foreground font-mono">{games.length} games sampled · {lang==="id"?"dari 2 bulan terakhir":"from last ~2 months"}</div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Stat({ label, value, icon: Icon, color = "muted-foreground", hint }: { label: string; value: string; icon?: any; color?: string; hint?: string }) {
  return (
    <div className="glass p-4">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1">
        {Icon && <Icon className="size-3" />} {label}
      </div>
      <div className="text-2xl font-bold mt-1" style={{ color: color === "muted-foreground" ? undefined : `var(--${color})` }}>{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{hint}</div>}
    </div>
  );
}

function RepBars({ list }: { list: any[] }) {
  const max = Math.max(1, ...list.map(r => r.count));
  return (
    <div className="space-y-1">
      {list.length === 0 && <div className="text-xs text-muted-foreground">—</div>}
      {list.map(r => {
        const winPct = Math.round((r.wins / Math.max(1, r.count)) * 100);
        return (
          <div key={r.line} className="space-y-0.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="truncate max-w-[60%]">{r.line}</span>
              <span className="text-muted-foreground">{r.count} · {winPct}% W</span>
            </div>
            <div className="h-1 bg-secondary rounded">
              <div className="h-full rounded bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)]" style={{ width: `${(r.count / max) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
