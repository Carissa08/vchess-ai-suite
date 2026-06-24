import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { fetchChessComRecent, fetchChessComStats, fetchLichessRecent, fetchLichessStats, type PlatformStats, type RecentGame } from "@/lib/chess/apis";
import { computeStalker, type StalkerInsights } from "@/lib/chess/stalker";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Trophy, TrendingUp, Clock, Target } from "lucide-react";

export const Route = createFileRoute("/import")({ component: ImportPage });

function ImportPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [cc, setCc] = useState("");
  const [li, setLi] = useState("");
  const [loading, setLoading] = useState<null | "chesscom" | "lichess">(null);
  const [ccStats, setCcStats] = useState<PlatformStats | null>(null);
  const [liStats, setLiStats] = useState<PlatformStats | null>(null);
  const [ccGames, setCcGames] = useState<RecentGame[]>([]);
  const [liGames, setLiGames] = useState<RecentGame[]>([]);
  const [insights, setInsights] = useState<{ chesscom?: StalkerInsights; lichess?: StalkerInsights }>({});

  async function pull(platform: "chesscom" | "lichess") {
    const username = platform === "chesscom" ? cc.trim() : li.trim();
    if (!username) return;
    setLoading(platform);
    try {
      if (platform === "chesscom") {
        const [s, g] = await Promise.all([fetchChessComStats(username), fetchChessComRecent(username, 2)]);
        setCcStats(s); setCcGames(g);
        const ins = computeStalker(g, username);
        setInsights(prev => ({ ...prev, chesscom: ins }));
        await persist("chesscom", username, s, ins);
      } else {
        const [s, g] = await Promise.all([fetchLichessStats(username), fetchLichessRecent(username, 50)]);
        setLiStats(s); setLiGames(g);
        const ins = computeStalker(g, username);
        setInsights(prev => ({ ...prev, lichess: ins }));
        await persist("lichess", username, s, ins);
      }
      toast.success(lang === "id" ? "Data ditarik" : "Data pulled");
    } catch (e: any) {
      toast.error(e?.message || "Failed");
    } finally { setLoading(null); }
  }

  async function persist(platform: "chesscom" | "lichess", username: string, stats: PlatformStats, ins: StalkerInsights) {
    if (!user) return;
    await supabase.from("account_imports").upsert({
      user_id: user.id, platform, external_username: username,
      stats: { ...stats, insights: ins }, last_synced_at: new Date().toISOString(),
    }, { onConflict: "user_id,platform,external_username" });
    const update: any = {
      stalker_score: Math.max(ins.score, 0),
      stalker_data: ins as any,
    };
    update[platform === "chesscom" ? "chesscom_username" : "lichess_username"] = username;
    await supabase.from("profiles").update(update).eq("user_id", user.id);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold">{t("imp_title")}</h1>
          <p className="text-muted-foreground mt-1">{t("imp_sub")}</p>
        </header>

        <div className="grid md:grid-cols-2 gap-4">
          <PlatformCard
            name="Chess.com" accent="cyan"
            placeholder={t("imp_chesscom")} value={cc} setValue={setCc}
            onPull={() => pull("chesscom")} loading={loading === "chesscom"}
            stats={ccStats} insights={insights.chesscom}
            tPull={t("imp_pull")} tPulling={t("imp_pulling")}
          />
          <PlatformCard
            name="Lichess" accent="magenta"
            placeholder={t("imp_lichess")} value={li} setValue={setLi}
            onPull={() => pull("lichess")} loading={loading === "lichess"}
            stats={liStats} insights={insights.lichess}
            tPull={t("imp_pull")} tPulling={t("imp_pulling")}
          />
        </div>

        {(ccGames.length > 0 || liGames.length > 0) && (
          <div className="glass p-5">
            <h2 className="font-bold text-lg mb-3">{lang === "id" ? "Game Terbaru" : "Recent Games"}</h2>
            <div className="grid sm:grid-cols-2 gap-2 max-h-96 overflow-auto">
              {[...ccGames.slice(0, 20), ...liGames.slice(0, 20)].map((g, i) => (
                <a key={i} href={g.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-secondary/30 hover:bg-secondary/60 text-xs font-mono">
                  <div className="truncate">
                    <span className="text-foreground">{g.white}</span> <span className="text-muted-foreground">vs</span> <span className="text-foreground">{g.black}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] text-muted-foreground">{g.timeClass}</span>
                    <span className="font-bold">{g.result}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function PlatformCard({ name, accent, placeholder, value, setValue, onPull, loading, stats, insights, tPull, tPulling }: {
  name: string; accent: "cyan" | "magenta"; placeholder: string; value: string; setValue: (v: string) => void;
  onPull: () => void; loading: boolean; stats: PlatformStats | null; insights?: StalkerInsights; tPull: string; tPulling: string;
}) {
  return (
    <div className="glass p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-lg" style={{ color: `var(--${accent})` }}>{name}</h3>
        {stats && <span className="text-xs font-mono text-muted-foreground">@{stats.username}</span>}
      </div>
      <div className="flex gap-2">
        <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="bg-input/40" />
        <Button onClick={onPull} disabled={loading || !value.trim()} className="gap-1.5">
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          {loading ? tPulling : tPull}
        </Button>
      </div>
      {stats && (
        <>
          <div className="grid grid-cols-4 gap-2">
            {(["bullet", "blitz", "rapid", "classical"] as const).map(tc => (
              <MiniStat key={tc} label={tc} value={stats.ratings[tc] ?? "—"} />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 text-sm font-mono">
            <Pill icon={<Trophy className="size-3" />} label="W" value={stats.wins} color="success" />
            <Pill icon={<TrendingUp className="size-3" />} label="D" value={stats.draws} color="cyan" />
            <Pill icon={<Target className="size-3" />} label="L" value={stats.losses} color="danger" />
          </div>
        </>
      )}
      {insights && (
        <div className="pt-3 border-t border-border/60 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono uppercase tracking-widest text-muted-foreground">Stalker Score</span>
            <span className="text-3xl font-black text-gradient">{insights.score}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs font-mono">
            <Field label="Tilt" value={insights.tilt} />
            <Field label="Consistency" value={insights.consistency} />
            <Field label={<Clock className="size-3 inline" />} value={insights.preferredTimeClass} />
          </div>
          {insights.topOpenings.length > 0 && (
            <div className="text-xs">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Top openings</div>
              <div className="flex flex-wrap gap-1">
                {insights.topOpenings.map(o => (
                  <span key={o.name} className="px-2 py-0.5 rounded-full border border-border bg-secondary/30 font-mono text-[10px]">
                    {o.name} · {o.count}g · {Math.round(o.winRate * 100)}%
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="bg-secondary/30 rounded-lg p-2 text-center">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-lg font-bold font-mono">{value}</div>
    </div>
  );
}
function Pill({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5 py-1.5 rounded-md bg-secondary/30" style={{ color: `var(--${color})` }}>
      {icon}<span>{label}</span><span className="text-foreground font-bold">{value}</span>
    </div>
  );
}
function Field({ label, value }: { label: React.ReactNode; value: number | string }) {
  return (
    <div className="bg-secondary/30 rounded p-2">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="font-bold">{value}</div>
    </div>
  );
}
