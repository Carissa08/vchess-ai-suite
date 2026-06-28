import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { fetchChessComRecent, fetchChessComStats, fetchLichessRecent, fetchLichessStats, type PlatformStats } from "@/lib/chess/apis";
import { computeStalker, type StalkerInsights } from "@/lib/chess/stalker";
import { useState } from "react";
import { toast } from "sonner";
import { Telescope, Loader2, Crosshair, AlertTriangle, BookOpen, Brain, Shield, Swords, Clock as ClockIcon, Sparkles, Target, Zap } from "lucide-react";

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
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-6">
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
          <>
            <div className="glass p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">{stats.platform === "chesscom" ? "Chess.com" : "Lichess"}</div>
                  <div className="text-3xl font-bold">@{stats.username}</div>
                  {stats.country && <div className="text-xs text-muted-foreground font-mono">{stats.country}</div>}
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Stalker Score</div>
                  <div className="text-5xl font-black text-gradient">{insights.score}</div>
                  <div className="text-xs font-mono mt-1 px-2 py-0.5 rounded-full inline-block border border-[var(--magenta)]/40 text-[var(--magenta)]">
                    {insights.predictability.band}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                {(["bullet","blitz","rapid","classical"] as const).map(tc => (
                  <div key={tc} className="bg-secondary/30 rounded-lg p-3 text-center">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{tc}</div>
                    <div className="text-xl font-bold font-mono">{stats.ratings[tc] ?? "—"}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Predictability scale */}
            <div className="glass p-5 space-y-4">
              <div>
                <h3 className="font-bold flex items-center gap-2"><Sparkles className="size-4 text-[var(--cyan)]" /> What does it measure?</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Stalker Score menunjukkan seberapa mudah pemain diprediksi (0-100). Makin tinggi, makin mudah disiapkan karena polanya berulang.
                </p>
              </div>
              <PredictabilityBar score={insights.score} />
              <div className="grid sm:grid-cols-3 gap-3">
                {insights.predictability.factors.map((f) => (
                  <div key={f.label} className={`rounded-lg border p-3 ${f.active ? "border-[var(--magenta)]/60 bg-[var(--magenta)]/5" : "border-border bg-secondary/30 opacity-60"}`}>
                    <div className="text-2xl">{f.icon}</div>
                    <div className="font-semibold text-sm mt-1">{f.label}</div>
                    <div className="text-xs text-muted-foreground mt-1">{f.body}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Player Card */}
            <div className="glass p-5 space-y-4">
              <h3 className="font-bold flex items-center gap-2">🃏 Player Card</h3>
              <div className="grid md:grid-cols-[180px,1fr] gap-4 items-start">
                <div className="rounded-2xl p-5 text-center bg-gradient-to-br from-[var(--cyan)]/20 to-[var(--magenta)]/20 border border-border">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">OVR</div>
                  <div className="text-6xl font-black leading-none my-1">{insights.playerCard.ovr}</div>
                  <div className="text-xs font-mono">{insights.playerCard.archetype}</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <RingStat icon={<Swords className="size-4" />} label="ATTACK" value={insights.playerCard.attack} color="magenta" body="Agresi & trap usage. Tinggi = cari komplikasi." />
                  <RingStat icon={<Shield className="size-4" />} label="DEFENSE" value={insights.playerCard.defense} color="cyan" body="Soliditas saat tertekan. Tinggi = sulit dikalahkan." />
                  <RingStat icon={<ClockIcon className="size-4" />} label="TIME" value={insights.playerCard.time} color="violet" body="Manajemen jam. Tinggi = jarang kalah waktu." />
                  <RingStat icon={<Brain className="size-4" />} label="MENTAL" value={insights.playerCard.mental} color="cyan" body="Tilt resistance. Tinggi = bangkit cepat setelah kalah." />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono">🎭 Archetype: <b>{insights.playerCard.archetype}</b></span>
                <span className="font-mono">📈 Form (last {insights.recentForm.length}):</span>
                <div className="flex gap-1">
                  {insights.recentForm.map((f, i) => (
                    <span key={i} className={`w-5 h-5 rounded grid place-items-center text-[10px] font-bold ${f === "W" ? "bg-[var(--success)]/30 text-[var(--success)]" : f === "L" ? "bg-[var(--danger)]/30 text-[var(--danger)]" : "bg-secondary/60"}`}>{f}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Repertoire board-like grid */}
            <div className="grid md:grid-cols-2 gap-4">
              <RepertoireBoard title={lang === "id" ? "Top Repertoire" : "Top Repertoire"} list={insights.topOpenings} accent="cyan" />
              <RepertoireBoard title={lang === "id" ? "Kelemahan Opening" : "Opening Weaknesses"} list={insights.weakestOpenings} accent="magenta" />
            </div>

            {/* Traps Used & Falls Into */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className="glass p-5 space-y-3 border border-[var(--success)]/30">
                <div className="flex items-center gap-2">
                  <Target className="size-5 text-[var(--success)]" />
                  <h3 className="font-bold">Traps Used</h3>
                  <span className="text-xs text-muted-foreground">Use these!</span>
                </div>
                {insights.trapsUsed.length === 0 && <div className="text-sm text-muted-foreground">Belum ada perangkap dominan.</div>}
                {insights.trapsUsed.map(o => (
                  <div key={o.name} className="flex items-center justify-between text-sm px-3 py-2 rounded bg-[var(--success)]/10">
                    <span className="truncate">{o.name}</span>
                    <span className="font-mono text-xs text-[var(--success)]">{o.count}g · {Math.round(o.winRate*100)}%</span>
                  </div>
                ))}
              </div>
              <div className="glass p-5 space-y-3 border border-[var(--danger)]/30">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="size-5 text-[var(--danger)]" />
                  <h3 className="font-bold">Falls Into</h3>
                  <span className="text-xs text-muted-foreground">Watch out!</span>
                </div>
                {insights.fallsInto.length === 0 && <div className="text-sm text-muted-foreground">Tidak ada jebakan yang sering ditelan.</div>}
                {insights.fallsInto.map(o => (
                  <div key={o.name} className="flex items-center justify-between text-sm px-3 py-2 rounded bg-[var(--danger)]/10">
                    <span className="truncate">{o.name}</span>
                    <span className="font-mono text-xs text-[var(--danger)]">{o.count}g · {Math.round(o.winRate*100)}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Hunter Mode */}
            <div className="glass p-5 space-y-4 border border-[var(--magenta)]/30">
              <div className="flex items-center gap-2">
                <Crosshair className="size-5 text-[var(--magenta)]" />
                <h3 className="font-bold">Hunter Mode — How to Beat Them</h3>
              </div>
              <p className="text-sm text-muted-foreground">Analisis reaksi psikologis. Pemain dengan kelemahan mental lebih mudah dieksploitasi saat ditekan.</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <HunterStat emoji="🧘" label="Stability" value={insights.hunter.stability} suffix="" body="Konsistensi hasil." />
                <HunterStat emoji="😤" label="Tilt" value={insights.hunter.tilt} suffix="%" body="Bermain lebih buruk setelah kalah." invert />
                <HunterStat emoji="📉" label="Post-Loss" value={insights.hunter.postLoss} suffix="%" body="Win% di game setelah kalah." />
                <HunterStat emoji="⏱️" label="Timeouts" value={insights.hunter.timeouts} suffix="%" body="Kalah karena habis waktu." invert />
                <HunterStat emoji="💀" label="Loss streak" value={insights.hunter.lossStreak} suffix="" body="Beruntun kalah terpanjang." invert />
                <HunterStat emoji="🏳️" label="Resigns" value={insights.hunter.resigns} suffix="%" body="Menyerah sebelum mat." invert />
              </div>
              <div className="rounded-lg bg-[var(--magenta)]/10 p-3 text-sm">
                <div className="font-semibold flex items-center gap-1">💡 How to exploit</div>
                <ul className="list-disc list-inside text-muted-foreground mt-1 space-y-0.5">
                  {insights.hunter.howToBeat.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              </div>
            </div>

            {/* Overall Assessment */}
            <div className="glass p-5 space-y-4">
              <h3 className="font-bold flex items-center gap-2"><BookOpen className="size-5 text-[var(--cyan)]" /> Overall Assessment</h3>
              <p className="text-sm">{insights.assessment.summary}</p>
              <div className="grid md:grid-cols-3 gap-3">
                <AssessmentCol title="Strengths" tone="success" items={insights.assessment.strengths} />
                <AssessmentCol title="Areas to Improve" tone="danger" items={insights.assessment.improve} />
                <AssessmentCol title="Recommended Training" tone="cyan" items={insights.assessment.training} />
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function PredictabilityBar({ score }: { score: number }) {
  const bands = [
    { from: 0, to: 30, label: "Unpredictable", color: "var(--success)" },
    { from: 31, to: 60, label: "Moderate", color: "var(--cyan)" },
    { from: 61, to: 80, label: "Predictable", color: "var(--magenta)" },
    { from: 81, to: 100, label: "Very Easy", color: "var(--danger)" },
  ];
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden border border-border">
        {bands.map(b => (
          <div key={b.label} className="flex-1" style={{ background: `color-mix(in oklab, ${b.color} 40%, transparent)` }} />
        ))}
      </div>
      <div className="relative h-5 mt-1">
        <div className="absolute -translate-x-1/2 text-xs font-mono" style={{ left: `${Math.min(100,Math.max(0,score))}%` }}>▲ {score}</div>
      </div>
      <div className="grid grid-cols-4 text-[10px] text-center text-muted-foreground font-mono">
        {bands.map(b => <div key={b.label}>{b.from}-{b.to}<br/><span className="text-foreground">{b.label}</span></div>)}
      </div>
    </div>
  );
}

function RingStat({ icon, label, value, color, body }: { icon: React.ReactNode; label: string; value: number; color: string; body: string }) {
  const pct = Math.min(100, value);
  return (
    <div className="bg-secondary/30 rounded-lg p-3">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1">{icon} {label}</div>
        <div className="font-bold font-mono text-lg" style={{ color: `var(--${color})` }}>{value}</div>
      </div>
      <div className="mt-1.5 h-1.5 bg-background/60 rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `var(--${color})` }} />
      </div>
      <div className="text-[10px] text-muted-foreground mt-1.5">{body}</div>
    </div>
  );
}

function HunterStat({ emoji, label, value, suffix, body, invert }: { emoji: string; label: string; value: number; suffix: string; body: string; invert?: boolean }) {
  const bad = invert ? value >= 50 : value <= 40;
  return (
    <div className="bg-secondary/30 rounded-lg p-3">
      <div className="flex items-center justify-between">
        <div className="text-sm flex items-center gap-1.5"><span className="text-lg">{emoji}</span> {label}</div>
        <div className={`font-bold font-mono ${bad ? "text-[var(--danger)]" : "text-[var(--success)]"}`}>{value}{suffix}</div>
      </div>
      <div className="text-[10px] text-muted-foreground mt-1">{body}</div>
    </div>
  );
}

function AssessmentCol({ title, items, tone }: { title: string; items: { title: string; body: string }[]; tone: "success" | "danger" | "cyan" }) {
  return (
    <div className="space-y-2">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{title}</div>
      {items.map(i => (
        <div key={i.title} className={`rounded-lg p-3 border bg-secondary/30`} style={{ borderColor: `color-mix(in oklab, var(--${tone}) 40%, var(--border))` }}>
          <div className="font-semibold text-sm flex items-center gap-1"><Zap className="size-3.5" style={{ color: `var(--${tone})` }} /> {i.title}</div>
          <div className="text-xs text-muted-foreground mt-1">{i.body}</div>
        </div>
      ))}
    </div>
  );
}

function RepertoireBoard({ title, list, accent }: { title: string; list: { name: string; count: number; winRate: number }[]; accent: "cyan" | "magenta" }) {
  // chess.com-style 8x8 sample squares with opening rows overlayed
  return (
    <div className="glass p-4 space-y-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{title}</div>
      <div className="relative">
        <div className="absolute inset-0 grid grid-cols-8 grid-rows-8 rounded overflow-hidden opacity-25 pointer-events-none">
          {Array.from({ length: 64 }).map((_, i) => {
            const r = Math.floor(i / 8), c = i % 8;
            const dark = (r + c) % 2 === 1;
            return <div key={i} style={{ background: dark ? "#769656" : "#eeeed2" }} />;
          })}
        </div>
        <div className="relative p-2 space-y-1">
          {list.length === 0 && <div className="text-sm text-muted-foreground">—</div>}
          {list.map(o => (
            <div key={o.name} className="flex items-center justify-between text-sm px-3 py-2 rounded bg-background/80 backdrop-blur">
              <span className="truncate">{o.name}</span>
              <span className="font-mono text-xs" style={{ color: `var(--${accent})` }}>{o.count}g · {Math.round(o.winRate * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
