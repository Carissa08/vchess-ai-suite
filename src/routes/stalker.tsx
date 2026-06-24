import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { fetchChessComRecent, fetchChessComStats, fetchLichessRecent, fetchLichessStats, type PlatformStats } from "@/lib/chess/apis";
import { computeStalker, type StalkerInsights } from "@/lib/chess/stalker";
import { useState } from "react";
import { toast } from "sonner";
import { Telescope, Loader2 } from "lucide-react";

export const Route = createFileRoute("/stalker")({ component: Stalker });

function Stalker() {
  const { t, lang } = useI18n();
  const [username, setUsername] = useState("");
  const [platform, setPlatform] = useState<"chesscom" | "lichess">("chesscom");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [insights, setInsights] = useState<StalkerInsights | null>(null);

  async function run() {
    const u = username.trim(); if (!u) return;
    setLoading(true); setStats(null); setInsights(null);
    try {
      if (platform === "chesscom") {
        const [s, g] = await Promise.all([fetchChessComStats(u), fetchChessComRecent(u, 2)]);
        setStats(s); setInsights(computeStalker(g, u));
      } else {
        const [s, g] = await Promise.all([fetchLichessStats(u), fetchLichessRecent(u, 50)]);
        setStats(s); setInsights(computeStalker(g, u));
      }
    } catch (e: any) {
      toast.error(e?.message || "Stalk failed");
    } finally { setLoading(false); }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2">
            <Telescope className="size-7 text-[var(--magenta)]" /> {t("st_title")}
          </h1>
          <p className="text-muted-foreground mt-1">{t("st_sub")}</p>
        </header>

        <div className="glass p-4 flex flex-wrap gap-2 items-center">
          <div className="flex rounded-full border border-border p-0.5 text-xs font-mono">
            {(["chesscom", "lichess"] as const).map(p => (
              <button key={p} onClick={() => setPlatform(p)} className={`px-3 py-1 rounded-full ${platform === p ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {p === "chesscom" ? "Chess.com" : "Lichess"}
              </button>
            ))}
          </div>
          <Input value={username} onChange={e => setUsername(e.target.value)} placeholder={platform === "chesscom" ? "magnuscarlsen" : "DrNykterstein"} className="flex-1 min-w-[200px] bg-input/40" />
          <Button onClick={run} disabled={loading || !username.trim()} className="gap-1.5">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Telescope className="size-4" />} {t("st_search")}
          </Button>
        </div>

        {stats && insights && (
          <div className="glass p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">{stats.platform === "chesscom" ? "Chess.com" : "Lichess"}</div>
                <div className="text-3xl font-bold">@{stats.username}</div>
                {stats.country && <div className="text-xs text-muted-foreground font-mono">{stats.country}</div>}
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Stalker Score</div>
                <div className="text-5xl font-black text-gradient">{insights.score}</div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              {(["bullet", "blitz", "rapid", "classical"] as const).map(tc => (
                <div key={tc} className="bg-secondary/30 rounded-lg p-3 text-center">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{tc}</div>
                  <div className="text-xl font-bold font-mono">{stats.ratings[tc] ?? "—"}</div>
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{lang === "id" ? "Top Opening Repertoire" : "Top Opening Repertoire"}</div>
                {insights.topOpenings.length === 0 && <div className="text-sm text-muted-foreground">{t("empty")}</div>}
                {insights.topOpenings.map(o => (
                  <div key={o.name} className="flex items-center justify-between text-sm px-3 py-1.5 rounded bg-secondary/30">
                    <span className="truncate">{o.name}</span>
                    <span className="font-mono text-xs">{o.count}g · {Math.round(o.winRate * 100)}%</span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{lang === "id" ? "Kelemahan Opening" : "Opening Weaknesses"}</div>
                {insights.weakestOpenings.length === 0 && <div className="text-sm text-muted-foreground">{t("empty")}</div>}
                {insights.weakestOpenings.map(o => (
                  <div key={o.name} className="flex items-center justify-between text-sm px-3 py-1.5 rounded bg-secondary/30">
                    <span className="truncate">{o.name}</span>
                    <span className="font-mono text-xs text-[var(--magenta)]">{Math.round(o.winRate * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3 text-sm">
              <Metric label="Tilt" v={insights.tilt} max={100} color={insights.tilt > 50 ? "magenta" : "cyan"} />
              <Metric label="Consistency" v={insights.consistency} max={100} color="cyan" />
              <Metric label="White W%" v={Math.round(insights.whiteWinRate * 100)} max={100} color="cyan" />
              <Metric label="Black W%" v={Math.round(insights.blackWinRate * 100)} max={100} color="magenta" />
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{lang === "id" ? "Bentuk Terkini" : "Recent Form"}</div>
              <div className="flex gap-1">
                {insights.recentForm.map((f, i) => (
                  <span key={i} className={`w-6 h-6 rounded grid place-items-center text-xs font-bold ${f === "W" ? "bg-[var(--success)]/30 text-[var(--success)]" : f === "L" ? "bg-[var(--danger)]/30 text-[var(--danger)]" : "bg-secondary/60"}`}>{f}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function Metric({ label, v, max, color }: { label: string; v: number; max: number; color: string }) {
  const pct = Math.min(100, (v / max) * 100);
  return (
    <div className="bg-secondary/30 rounded-lg p-3">
      <div className="flex items-baseline justify-between">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="font-bold font-mono">{v}</div>
      </div>
      <div className="mt-1.5 h-1.5 bg-background/60 rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `var(--${color})` }} />
      </div>
    </div>
  );
}
