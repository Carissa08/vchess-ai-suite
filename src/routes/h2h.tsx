import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { TierGuard } from "@/components/TierGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { fetchChessComRecent, fetchChessComStats, fetchLichessRecent, fetchLichessStats, type PlatformStats, type RecentGame } from "@/lib/chess/apis";
import { computeInsights, type Insights } from "@/lib/chess/insights";
import { Loader2, Swords, Target, Brain, Timer, Download } from "lucide-react";
import { toast } from "sonner";
import { reviewGame } from "@/lib/ai.functions";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useFeatureUsage } from "@/lib/feature-limits";
import { UsageBadge } from "@/components/UsageBadge";

export const Route = createFileRoute("/h2h")({
  component: H2HPage,
  validateSearch: (s: Record<string, unknown>) => ({
    a: typeof s.a === "string" ? s.a : undefined,
    b: typeof s.b === "string" ? s.b : undefined,
  }),
});

type Side = { username: string; platform: "chesscom" | "lichess"; stats?: PlatformStats; games?: RecentGame[]; insights?: Insights };

function H2HPage() {
  const { lang } = useI18n();
  const reviewFn = useServerFn(reviewGame);
  const { user } = useAuth();
  const search = Route.useSearch();
  const usage = useFeatureUsage("h2h");
  const [a, setA] = useState<Side>({ username: search.a || "", platform: "chesscom" });
  const [b, setB] = useState<Side>({ username: search.b || "", platform: "lichess" });
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState<string>("");
  const [myAccounts, setMyAccounts] = useState<{ platform: string; external_username: string }[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase.from("account_imports").select("platform, external_username").eq("user_id", user.id).then(({ data }) => {
      setMyAccounts(data || []);
    });
  }, [user]);

  useEffect(() => {
    if ((search.a || search.b) && a.username && b.username && !loading && !a.insights) {
      // auto-run when arriving from /nemesis with both prefilled
      go();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.a, search.b]);

  function useMyAccount(target: "a" | "b") {
    const acct = myAccounts[0];
    if (!acct) return;
    const platform = (acct.platform === "lichess" ? "lichess" : "chesscom") as "chesscom" | "lichess";
    if (target === "a") setA({ ...a, platform, username: acct.external_username });
    else setB({ ...b, platform, username: acct.external_username });
  }

  async function loadSide(s: Side, setS: (s: Side) => void) {
    const fn = s.platform === "chesscom" ? fetchChessComStats : fetchLichessStats;
    const fnG = s.platform === "chesscom" ? fetchChessComRecent : fetchLichessRecent;
    const stats = await fn(s.username);
    const games = await fnG(s.username, 1).catch(() => [] as RecentGame[]);
    const ins = computeInsights(games, s.username);
    setS({ ...s, stats, games, insights: ins });
  }

  async function go() {
    if (!a.username || !b.username) { toast.error(lang==="id"?"Isi kedua username":"Fill both usernames"); return; }
    if (!usage.unlimited) {
      const r = await usage.consume();
      if (!r.ok) { toast.error(lang==="id"?"Kuota H2H gratis habis. Upgrade untuk tanpa batas.":"Free H2H quota used. Upgrade for unlimited."); return; }
    }
    setLoading(true); setPrediction("");
    try {
      await Promise.all([loadSide(a, setA), loadSide(b, setB)]);
    } catch (e: any) { toast.error(e?.message || "Failed"); }
    finally { setLoading(false); }
  }

  async function predict() {
    if (!a.insights || !b.insights) return;
    setPrediction(lang==="id"?"Memprediksi…":"Predicting…");
    try {
      const summary = `Compare two chess players for a hypothetical match.

PLAYER A: ${a.username} (${a.platform})
- ratings: ${JSON.stringify(a.stats?.ratings)}
- record W/L/D: ${a.insights.wins}/${a.insights.losses}/${a.insights.draws}
- white openings: ${a.insights.whiteRepertoire.map(r => `${r.line} (${r.count})`).join("; ")}
- black openings: ${a.insights.blackRepertoire.map(r => `${r.line} (${r.count})`).join("; ")}
- avg moves: ${a.insights.avgMoves}, short-game rate: ${a.insights.shortGameRate}%, tilt: ${a.insights.tilt}, consistency: ${a.insights.consistency}

PLAYER B: ${b.username} (${b.platform})
- ratings: ${JSON.stringify(b.stats?.ratings)}
- record W/L/D: ${b.insights.wins}/${b.insights.losses}/${b.insights.draws}
- white openings: ${b.insights.whiteRepertoire.map(r => `${r.line} (${r.count})`).join("; ")}
- black openings: ${b.insights.blackRepertoire.map(r => `${r.line} (${r.count})`).join("; ")}
- avg moves: ${b.insights.avgMoves}, short-game rate: ${b.insights.shortGameRate}%, tilt: ${b.insights.tilt}, consistency: ${b.insights.consistency}

Write a concise matchup prediction in ${lang === "id" ? "Bahasa Indonesia" : "English"}: who is favored and why, opening clash, time-pressure edge, tactical vs positional fit, and predicted score for a 10-game blitz match.`;
      const r = await reviewFn({ data: { pgn: summary, language: lang, classifications: [] } });
      setPrediction(r.review);
    } catch (e: any) { setPrediction((lang==="id"?"Gagal: ":"Failed: ") + (e?.message || "")); }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Swords className="size-7 text-[var(--violet)]" /> Head-to-Head</h1>
            <p className="text-muted-foreground mt-1">{lang==="id"?"Bandingkan dua pemain Chess.com/Lichess: opening, taktik, time pressure, dan prediksi matchup.":"Compare two Chess.com/Lichess players: openings, tactics, time pressure, matchup prediction."}</p>
          </div>
          <UsageBadge usage={usage} feature="H2H" />
        </header>

        {!myAccounts.length && (
          <div className="glass p-4 text-sm flex items-center justify-between gap-3 flex-wrap border border-[var(--cyan)]/30">
            <span className="text-muted-foreground">{lang==="id"?"Sambungkan akun Chess.com/Lichess Anda untuk auto-isi data.":"Connect your Chess.com / Lichess account to auto-fill data."}</span>
            <Link to="/import" className="text-[var(--cyan)] text-sm"><Download className="size-3.5 inline" /> {lang==="id"?"Impor sekarang →":"Import now →"}</Link>
          </div>
        )}
        {myAccounts.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="text-muted-foreground">{lang==="id"?"Akun Anda:":"Your account:"}</span>
            {myAccounts.map(a => (
              <span key={`${a.platform}-${a.external_username}`} className="font-mono px-2 py-0.5 rounded bg-secondary/50">
                {a.platform} · @{a.external_username}
              </span>
            ))}
            <button onClick={() => useMyAccount("a")} className="text-[var(--cyan)] hover:underline">→ Player A</button>
            <button onClick={() => useMyAccount("b")} className="text-[var(--magenta)] hover:underline">→ Player B</button>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          {[{s: a, set: setA, color: "cyan", label: "A"}, {s: b, set: setB, color: "magenta", label: "B"}].map(({s, set, color, label}) => (
            <div key={label} className="glass p-5 space-y-3">
              <div className={`text-xs font-mono uppercase tracking-widest text-[var(--${color})]`}>Player {label}</div>
              <div className="flex gap-2">
                <select value={s.platform} onChange={(e) => set({ ...s, platform: e.target.value as any })}
                  className="bg-input/40 border border-border rounded px-2 text-sm">
                  <option value="chesscom">Chess.com</option>
                  <option value="lichess">Lichess</option>
                </select>
                <Input value={s.username} onChange={(e) => set({ ...s, username: e.target.value })} placeholder="username" className="bg-input/40" />
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <Button onClick={go} disabled={loading} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)] text-background border-0">
            {loading ? <><Loader2 className="size-4 animate-spin" /> {lang==="id"?"Memuat…":"Loading…"}</> : <>{lang==="id"?"Bandingkan":"Compare"}</>}
          </Button>
          {a.insights && b.insights && (
            <Button variant="outline" onClick={predict}><Brain className="size-4" /> {lang==="id"?"Prediksi AI":"AI Prediction"}</Button>
          )}
        </div>

        {a.insights && b.insights && (
          <div className="grid md:grid-cols-2 gap-4">
            <ComparePanel side={a} other={b} />
            <ComparePanel side={b} other={a} />
          </div>
        )}

        {prediction && (
          <div className="glass p-5">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1"><Brain className="size-3 text-[var(--cyan)]" /> {lang==="id"?"Prediksi Matchup":"Matchup Prediction"}</div>
            <div className="whitespace-pre-wrap text-sm leading-relaxed">{prediction}</div>
          </div>
        )}
      </div>
      </TierGuard>
    </AppShell>
  );
}

function ComparePanel({ side, other }: { side: Side; other: Side }) {
  const i = side.insights!; const oi = other.insights!;
  return (
    <div className="glass p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm text-muted-foreground">{side.platform}</div>
          <div className="text-xl font-bold">{side.username}</div>
        </div>
        <div className="text-right text-xs font-mono">
          {Object.entries(side.stats?.ratings || {}).map(([k, v]) => (
            <div key={k}><span className="text-muted-foreground">{k}</span> <span className="text-[var(--cyan)] font-bold">{v}</span></div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <Metric label="Win" value={`${i.winRate}%`} compare={i.winRate - oi.winRate} />
        <Metric label="Tilt" value={`${i.tilt}`} compare={oi.tilt - i.tilt} suffix="↓ better" />
        <Metric label="Consistency" value={`${i.consistency}`} compare={i.consistency - oi.consistency} />
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 flex items-center gap-1"><Target className="size-3" /> Top White Openings</div>
        <div className="space-y-1 text-xs">
          {i.whiteRepertoire.length === 0 && <div className="text-muted-foreground">—</div>}
          {i.whiteRepertoire.map((r) => (
            <div key={r.line} className="flex justify-between gap-2 font-mono">
              <span className="truncate">{r.line}</span>
              <span className="text-muted-foreground">{r.count} · {Math.round(r.wins/Math.max(1,r.count)*100)}%</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 flex items-center gap-1"><Target className="size-3" /> Top Black Openings</div>
        <div className="space-y-1 text-xs">
          {i.blackRepertoire.length === 0 && <div className="text-muted-foreground">—</div>}
          {i.blackRepertoire.map((r) => (
            <div key={r.line} className="flex justify-between gap-2 font-mono">
              <span className="truncate">{r.line}</span>
              <span className="text-muted-foreground">{r.count} · {Math.round(r.wins/Math.max(1,r.count)*100)}%</span>
            </div>
          ))}
        </div>
      </div>
      <div className="text-xs flex items-center justify-between text-muted-foreground"><span className="flex items-center gap-1"><Timer className="size-3" /> avg moves</span><span className="font-mono">{i.avgMoves}</span></div>
    </div>
  );
}

function Metric({ label, value, compare, suffix }: { label: string; value: string; compare: number; suffix?: string }) {
  const better = compare > 0;
  return (
    <div className="glass p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-xl font-bold">{value}</div>
      <div className={`text-[10px] font-mono ${better ? "text-emerald-400" : compare < 0 ? "text-red-400" : "text-muted-foreground"}`}>
        {compare === 0 ? "=" : (compare > 0 ? "+" : "") + Math.round(compare)} {suffix}
      </div>
    </div>
  );
}
