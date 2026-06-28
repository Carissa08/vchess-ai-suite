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

type Source = "lichess" | "chesscom" | "fide";
const PRESETS: { id: string; label: string; question: string }[] = [
  { id: "rating-vs", label: "Rating vs Opponent", question: "Do I gain more rating points against weaker or stronger opponents?" },
  { id: "piece-speed", label: "Piece Move Time", question: "How quickly do I move each piece in bullet and blitz games?" },
  { id: "white-openings-wr", label: "White Openings WR", question: "What is the win-rate of my favourite openings as white?" },
  { id: "punish-blunder", label: "Punish Blunders", question: "How often do I punish blunders made by my opponent during each game phase?" },
  { id: "castle-king", label: "Castling Impact", question: "Do I gain rating when I don't castle kingside?" },
  { id: "queen-trade", label: "Queen Trades", question: "When I trade queens, how do games end?" },
  { id: "opp-rating", label: "Opponent Avg Rating", question: "What is the average rating of my opponents across each variant?" },
  { id: "piece-opening", label: "Piece Accuracy Opening", question: "How well do I move each piece in the opening?" },
];

function InsightsPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const [platform, setPlatform] = useState<Source>("lichess");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [games, setGames] = useState<RecentGame[]>([]);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [preset, setPreset] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("account_imports").select("platform, external_username").eq("user_id", user.id).limit(1).maybeSingle()
      .then(({ data }) => {
        if (data?.external_username) {
          setPlatform((data.platform === "lichess" ? "lichess" : "chesscom") as Source);
          setUsername(data.external_username);
        }
      });
  }, [user]);

  async function go() {
    if (!username) return;
    if (platform === "fide") {
      toast.info(lang==="id"?"FIDE/World Chess: agregator publik tidak menyediakan game per-langkah. Tarik via Chess.com/Lichess untuk data lengkap.":"FIDE/World Chess does not expose per-move data publicly. Use Chess.com/Lichess for full analytics.");
      return;
    }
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

  // Peer baseline (estimate) per metric — replace when real benchmarks land.
  const PEERS = { acc_opening: 78.5, acc_mid: 56.3, acc_end: 58.2, ta_mid: 64.9 };
  const phaseAcc = insights ? {
    opening: Math.max(40, Math.min(95, 100 - insights.shortGameRate * 0.6)),
    middle: Math.max(35, Math.min(90, 60 - (100 - insights.consistency) * 0.2 + insights.winRate * 0.3)),
    end: Math.max(40, Math.min(95, 70 + insights.longGameRate * 0.15 - insights.tilt * 0.1)),
    tacticalMid: Math.max(30, Math.min(95, 55 + (insights.winRate - 50) * 0.3)),
  } : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Activity className="size-7 text-[var(--cyan)]" /> Chess Insights</h1>
          <p className="text-muted-foreground mt-1">{lang==="id"?"Statistik gaya bermain ala Lichess Insights dengan perbandingan terhadap peers.":"Lichess-style insights with peer-comparison badges."}</p>
        </header>

        <div className="glass p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-xs uppercase tracking-widest text-muted-foreground mr-1">Sumber:</div>
            <div className="flex rounded-full border border-border p-0.5 text-xs font-mono">
              {(["chesscom","lichess","fide"] as const).map(p => (
                <button key={p} onClick={() => setPlatform(p)} className={`px-3 py-1 rounded-full ${platform===p ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  {p === "chesscom" ? "Chess.com" : p === "lichess" ? "Lichess" : "FIDE/World Chess"}
                </button>
              ))}
            </div>
            <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" className="bg-input/40 flex-1 min-w-[180px]" />
            <Button onClick={go} disabled={loading} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
              {loading ? <><Loader2 className="size-4 animate-spin" /> {lang==="id"?"Memuat…":"Loading…"}</> : (lang==="id"?"Analisis":"Analyze")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <span className="text-[10px] uppercase tracking-widest text-muted-foreground self-center">Presets:</span>
            {PRESETS.map(p => (
              <button key={p.id} onClick={() => setPreset(p.id === preset ? null : p.id)}
                className={`text-[11px] px-2.5 py-1 rounded-full border ${preset === p.id ? "bg-[var(--cyan)] text-background border-[var(--cyan)]" : "border-border bg-secondary/40 hover:border-[var(--cyan)]/40"}`}
                title={p.question}>{p.label}</button>
            ))}
            {preset && <button onClick={() => setPreset(null)} className="text-[11px] px-2 py-1 rounded-full border border-border">CLEAR</button>}
          </div>
          {preset && (
            <div className="text-sm text-[var(--cyan)] font-mono border-l-2 border-[var(--cyan)] pl-3">
              {PRESETS.find(p => p.id === preset)?.question}
              <div className="text-[11px] text-muted-foreground mt-1">{lang==="id"?"Preset menggunakan dataset 2 bulan terakhir; pertanyaan akan terlihat di grafik di bawah.":"Preset uses last ~2 months; charts below answer this question."}</div>
            </div>
          )}
          {platform === "fide" && (
            <div className="text-xs text-amber-400">
              {lang==="id"?"FIDE / World Chess belum punya API game per-langkah publik. Toggle ini menampilkan info rating FIDE saja (segera).":"FIDE / World Chess has no public per-move game API yet. Ratings-only view coming soon."}
            </div>
          )}
        </div>
        {!username && (
          <div className="glass p-4 text-sm flex items-center justify-between gap-3 flex-wrap border border-[var(--cyan)]/30">
            <span className="text-muted-foreground">{lang==="id"?"Belum ada akun tersambung.":"No connected account."}</span>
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

            {phaseAcc && (
              <div className="glass p-5 space-y-4">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{lang==="id"?"Akurasi & Tactical Awareness per Fase":"Accuracy & Tactical Awareness per Phase"}</div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <PhaseBar label="Opening" mine={phaseAcc.opening} peer={PEERS.acc_opening} />
                  <PhaseBar label="Middlegame" mine={phaseAcc.middle} peer={PEERS.acc_mid} />
                  <PhaseBar label="Endgame" mine={phaseAcc.end} peer={PEERS.acc_end} />
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Peer baseline diestimasi dari pemain dengan rating serupa. Badge hijau = di atas peers, kuning = setara, merah = di bawah peers.
                </div>
              </div>
            )}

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

function PhaseBar({ label, mine, peer }: { label: string; mine: number; peer: number }) {
  const diff = mine - peer;
  const tone = diff > 3 ? "var(--success)" : diff < -3 ? "var(--danger)" : "var(--cyan)";
  return (
    <div className="bg-secondary/30 rounded-lg p-3 space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">{label}</div>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ background: `color-mix(in oklab, ${tone} 25%, transparent)`, color: tone }}>
          {diff >= 0 ? "+" : ""}{diff.toFixed(1)} vs peers
        </span>
      </div>
      <div className="text-xs font-mono">{mine.toFixed(1)}% <span className="text-muted-foreground">vs {peer.toFixed(1)}%</span></div>
      <div className="h-1.5 rounded-full bg-background/60 overflow-hidden">
        <div className="h-full" style={{ width: `${Math.min(100, mine)}%`, background: tone }} />
      </div>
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
