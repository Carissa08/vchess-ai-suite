import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ChessBoard } from "@/lib/chess/board";
import { EvalChart } from "@/components/EvalChart";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { ArrowRight, Brain, Crosshair, Download, FileSearch, Flame, LineChart, Sparkles, Telescope, Wand2 } from "lucide-react";
import { parseAndAnalyze, SAMPLE_PGN } from "@/lib/chess/pgn";
import { useMemo } from "react";

export const Route = createFileRoute("/")({ component: Landing });

function Landing() {
  const { t, lang } = useI18n();
  const demo = useMemo(() => parseAndAnalyze(SAMPLE_PGN), []);
  const lastMove = demo.moves[demo.moves.length - 1];

  const features = [
    { icon: FileSearch, k: "feat_analyzer", to: "/analyze", color: "cyan" },
    { icon: Download, k: "feat_import", to: "/import", color: "magenta" },
    { icon: Telescope, k: "feat_stalker", to: "/stalker", color: "violet" },
    { icon: Brain, k: "feat_coach", to: "/coach", color: "cyan" },
    { icon: Sparkles, k: "feat_profile", to: "/profile", color: "magenta" },
    { icon: Crosshair, k: "feat_opening", to: "/import", color: "violet" },
    { icon: Flame, k: "feat_psych", to: "/stalker", color: "cyan" },
  ] as const;

  return (
    <AppShell>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 grid-lines opacity-40" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 pt-14 pb-20 grid lg:grid-cols-[1.1fr_1fr] gap-10 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-secondary/40 text-xs font-mono uppercase tracking-widest text-[var(--cyan)]">
              <Sparkles className="size-3" /> {t("hero_eyebrow")}
            </div>
            <h1 className="mt-5 text-5xl sm:text-6xl font-black leading-[1.05] tracking-tight">
              {t("hero_title").split(" ").map((w, i) => (
                <span key={i} className={i % 2 === 1 ? "text-gradient" : ""}>{w} </span>
              ))}
            </h1>
            <p className="mt-5 text-lg text-muted-foreground max-w-xl">{t("hero_sub")}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0 hover:opacity-90 gap-1.5">
                <Link to="/analyze">{t("hero_cta_analyze")} <ArrowRight className="size-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-secondary/30">
                <Link to="/coach"><Brain className="size-4" /> {t("hero_cta_coach")}</Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <Link to="/import"><Download className="size-4" /> {t("hero_cta_import")}</Link>
              </Button>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 max-w-md">
              <Stat label={lang === "id" ? "Engine" : "Engine"} value="Stockfish + AI" sub="hybrid" />
              <Stat label={lang === "id" ? "Platform" : "Platforms"} value="3" sub="chess.com · lichess · pgn" />
              <Stat label={lang === "id" ? "Coach" : "Coach"} value="6" sub="personalities" />
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 bg-gradient-to-br from-[var(--cyan)]/20 via-transparent to-[var(--magenta)]/20 blur-2xl rounded-full" />
            <div className="relative glass p-4 sm:p-6 space-y-4 animate-float">
              <div className="flex items-center justify-between">
                <div className="text-xs font-mono text-muted-foreground">DEMO · Sicilian Najdorf</div>
                <div className="flex items-center gap-1.5 text-xs"><LineChart className="size-3.5 text-[var(--cyan)]" /> eval graph</div>
              </div>
              <div className="grid sm:grid-cols-[auto_1fr] gap-4 items-start">
                <ChessBoard fen={lastMove?.fen} size={300} highlight={{ to: lastMove?.san?.replace(/[+#x!?]/g, "").slice(-2) }} />
                <div className="space-y-2">
                  <EvalChart moves={demo.moves} />
                  <div className="text-xs text-muted-foreground font-mono">
                    {demo.moves.length} plies · classified: {demo.moves.filter(m => m.classification === "blunder").length} blunders · {demo.moves.filter(m => m.classification === "brilliant").length} brilliant
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="relative">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <h2 className="text-3xl sm:text-4xl font-bold">
            <span className="text-gradient">{t("feat_title")}</span>
          </h2>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <Link
                  key={f.k}
                  to={f.to}
                  className="glass p-6 group hover:translate-y-[-2px] transition-transform"
                >
                  <div className={`inline-flex w-10 h-10 rounded-lg items-center justify-center mb-3`} style={{ background: `color-mix(in oklab, var(--${f.color}) 20%, transparent)`, color: `var(--${f.color})` }}>
                    <Icon className="size-5" />
                  </div>
                  <div className="font-bold text-lg">{t(`${f.k}_t` as const)}</div>
                  <p className="text-sm text-muted-foreground mt-1.5">{t(`${f.k}_d` as const)}</p>
                  <div className="mt-3 text-xs text-[var(--cyan)] font-mono group-hover:translate-x-1 transition-transform inline-flex items-center gap-1">
                    {lang === "id" ? "Buka" : "Open"} <ArrowRight className="size-3" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-20">
        <div className="glass p-10 text-center relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-[var(--cyan)]/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-[var(--magenta)]/20 blur-3xl" />
          <Wand2 className="size-8 mx-auto text-[var(--cyan)]" />
          <h3 className="mt-3 text-2xl font-bold">{lang === "id" ? "Mulai dengan satu PGN" : "Start with one PGN"}</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            {lang === "id" ? "Tempel game, dapatkan grafik evaluasi + review AI dalam hitungan detik." : "Paste a game, get the eval graph + AI review in seconds."}
          </p>
          <div className="mt-5">
            <Button asChild size="lg" className="bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)] text-background border-0">
              <Link to="/analyze">{t("hero_cta_analyze")} <ArrowRight className="size-4" /></Link>
            </Button>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">{label}</div>
      <div className="text-lg font-bold">{value}</div>
      <div className="text-[10px] text-muted-foreground font-mono">{sub}</div>
    </div>
  );
}
