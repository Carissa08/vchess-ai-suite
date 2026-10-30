import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/AppShell";
import { ChessBoard } from "@/lib/chess/board";
import { EvalChart } from "@/components/EvalChart";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { safeParseAndAnalyze, SAMPLE_PGN, validateFen, type AnalyzedMove, type MoveClass, type ParseResult } from "@/lib/chess/pgn";
import { reviewGame } from "@/lib/ai.functions";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Upload, Save, Sparkles, ChevronLeft, ChevronRight, Loader2, Cpu, AlertTriangle, BookOpen } from "lucide-react";
import { getEngine, disposeEngine } from "@/lib/chess/stockfish";
import { Chess } from "chess.js";
import { reviewMoves, type ReviewSummary } from "@/lib/chess/review";
import { AccuracyGlossary } from "@/components/AccuracyGlossary";
import { useFeatureUsage } from "@/lib/feature-limits";
import { UsageBadge } from "@/components/UsageBadge";
import { z } from "zod";

export const Route = createFileRoute("/analyze")({
  component: Analyze,
  validateSearch: z.object({ id: z.string().optional() }),
});

const CLASS_META: Record<MoveClass, { icon: string; id: string; en: string }> = {
  brilliant: { icon: "!!", id: "Brilian", en: "Brilliant" },
  great: { icon: "!", id: "Hebat", en: "Great" },
  best: { icon: "★", id: "Terbaik", en: "Best" },
  excellent: { icon: "✓+", id: "Sangat Baik", en: "Excellent" },
  good: { icon: "✓", id: "Baik", en: "Good" },
  book: { icon: "B", id: "Buku", en: "Book" },
  inaccuracy: { icon: "?!", id: "Tidak Akurat", en: "Inaccuracy" },
  mistake: { icon: "?", id: "Kesalahan", en: "Mistake" },
  blunder: { icon: "??", id: "Blunder", en: "Blunder" },
};
const fmtEval = (cp?: number) => cp == null ? "–" : Math.abs(cp) >= 90000 ? (cp > 0 ? "+M" : "-M") : `${cp >= 0 ? "+" : ""}${(cp / 100).toFixed(1)}`;

const CLASS_COLOR: Record<MoveClass, string> = {
  brilliant: "text-[var(--cyan)]",
  great: "text-[var(--cyan)]",
  best: "text-[var(--success)]",
  excellent: "text-[var(--success)]",
  good: "text-[var(--success)]",
  book: "text-muted-foreground",
  inaccuracy: "text-[var(--warning)]",
  mistake: "text-[var(--magenta)]",
  blunder: "text-[var(--danger)]",
};

function Analyze() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const reviewFn = useServerFn(reviewGame);
  const usage = useFeatureUsage("analyze");
  const [pgnText, setPgnText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [review, setReview] = useState<string>("");
  const [activeIdx, setActiveIdx] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [refining, setRefining] = useState(false);
  const [refineProgress, setRefineProgress] = useState<{ done: number; total: number; depth: number } | null>(null);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const { id: savedId } = Route.useSearch();

  useEffect(() => () => disposeEngine(), []);

  // Auto-load a saved game from ?id=
  useEffect(() => {
    if (!savedId) return;
    (async () => {
      const { data } = await supabase.from("saved_games").select("pgn").eq("id", savedId).maybeSingle();
      if (data?.pgn) {
        setPgnText(data.pgn);
        const parsed = safeParseAndAnalyze(data.pgn);
        setResult(parsed);
        setActiveIdx(Math.max(0, parsed.moves.length - 1));
      }
    })();
  }, [savedId]);

  const active: AnalyzedMove | undefined = result?.moves[activeIdx];

  async function run() {
    const text = pgnText.trim();
    if (!text) { toast.error(lang === "id" ? "PGN kosong" : "PGN is empty"); return; }
    if (!usage.unlimited) {
      const r = await usage.consume();
      if (!r.ok) { toast.error(lang === "id" ? "Kuota analisis gratis habis. Upgrade untuk tanpa batas." : "Free analyze quota used. Upgrade for unlimited."); return; }
    }
    // Maybe it's a FEN, not a PGN
    if (!text.includes("\n") && text.split(/\s+/).length >= 4 && /\//.test(text)) {
      const v = validateFen(text);
      if (!v.ok) { toast.error((lang === "id" ? "FEN tidak valid: " : "Invalid FEN: ") + v.reason); return; }
      // Build a 0-move "game" from the FEN
      try {
        const c = new Chess(); c.load(text);
        const fenResult: ParseResult = { ok: true, headers: { FEN: text }, moves: [], finalFen: c.fen(), result: "*", warnings: [] };
        setResult(fenResult);
        toast.success(lang === "id" ? "FEN dimuat" : "FEN loaded");
        return;
      } catch (e: any) {
        toast.error(e?.message || "Invalid FEN");
        return;
      }
    }
    setAnalyzing(true);
    setReview("");
    try {
      const parsed = safeParseAndAnalyze(pgnText);
      setResult(parsed);
      setActiveIdx(Math.max(0, parsed.moves.length - 1));
      if (parsed.error) {
        toast.error(parsed.error);
      } else if (parsed.warnings.length) {
        toast.warning(parsed.warnings[0]);
      }
      if (parsed.moves.length === 0) return;
      const reviewed = await refineWithStockfish(parsed);
      if (!reviewed) return;
      const r = await reviewFn({
        data: {
          pgn: pgnText,
          language: lang,
          classifications: reviewed.slice(0, 100).map((m: AnalyzedMove) => ({
            ply: m.ply, san: m.san, classification: m.classification, evalDelta: Math.round(m.evalDelta),
          })),
        },
      });
      setReview(r.review);
    } catch (e: any) {
      toast.error(e?.message || "Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  }

  async function save() {
    if (!user) { toast.error(lang === "id" ? "Masuk dulu untuk menyimpan" : "Sign in to save"); return; }
    if (!result) return;
    const h = result.headers;
    const { error } = await supabase.from("saved_games").insert({
      user_id: user.id,
      pgn: pgnText,
      white: h.White || "?",
      black: h.Black || "?",
      result: result.result,
      event: h.Event || null,
      source: "analyzer",
      analysis: { review, summary: countByClass(result.moves) },
    });
    if (error) toast.error(error.message); else toast.success(lang === "id" ? "Tersimpan ke library" : "Saved to library");
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    f.text().then(setPgnText);
  }

  async function refineWithStockfish(base?: ParseResult): Promise<AnalyzedMove[] | null> {
    const src = base ?? result;
    if (!src || src.moves.length === 0) return null;
    setRefining(true); setSummary(null);
    setRefineProgress({ done: 0, total: src.moves.length, depth: 0 });
    try {
      const { moves, summary } = await reviewMoves(src.moves, {
        startFen: src.headers.FEN, lang: lang as "id" | "en",
        onProgress: (done, total, mv) => {
          setRefineProgress({ done, total, depth: 0 });
          setResult({ ...src, moves: [...mv] });
        },
      });
      setResult({ ...src, moves });
      setSummary(summary);
      toast.success(lang === "id" ? "Analisis engine selesai" : "Engine review done");
      return moves;
    } catch (e: any) {
      toast.error(e?.message || "Engine error");
      return null;
    } finally { setRefining(false); }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold">{t("an_title")}</h1>
            <p className="text-muted-foreground mt-1">{t("an_sub")}</p>
          </div>
          <UsageBadge usage={usage} feature="Analisis" />
        </header>

        <div className="grid lg:grid-cols-[1fr_1.4fr] gap-6">
          <div className="glass p-5 space-y-3">
            <Textarea
              value={pgnText}
              onChange={(e) => setPgnText(e.target.value)}
              rows={10}
              placeholder={t("an_paste")}
              className="font-mono text-xs bg-input/40"
            />
            <div className="flex flex-wrap gap-2">
              <Button onClick={run} disabled={analyzing} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
                {analyzing ? <><Loader2 className="size-4 animate-spin" /> {t("an_running")}</> : <><Sparkles className="size-4" /> {t("an_run")}</>}
              </Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()}><Upload className="size-4" /> {t("an_upload")}</Button>
              <input ref={fileRef} type="file" accept=".pgn,text/plain" className="hidden" onChange={onFile} />
              <Button variant="ghost" onClick={() => setPgnText(SAMPLE_PGN)}>{t("an_loadsample")}</Button>
              {result && (
                <Button variant="outline" onClick={save}><Save className="size-4" /> {t("an_save")}</Button>
              )}
              {result && (
                <Button variant="outline" onClick={() => refineWithStockfish()} disabled={refining}>
                  {refining ? <><Loader2 className="size-4 animate-spin" /> Stockfish {refineProgress ? `${refineProgress.done}/${refineProgress.total}` : ""}</> : <><Cpu className="size-4" /> {lang === "id" ? "Analisis ulang" : "Re-analyze"}</>}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {lang === "id" ? "Engine: heuristik cepat untuk pratinjau, atau Stockfish (single-thread WASM, depth 12) untuk evaluasi akurat dengan grafik real." : "Engine: fast heuristic preview, or Stockfish (single-thread WASM, depth 12) for accurate evaluation + real graph."}
            </p>
          </div>

          <div className="space-y-4">
            {result ? (
              <>
                {(result.error || result.warnings.length > 0) && (
                  <div className="glass p-3 border border-[var(--warning)]/40 text-xs flex items-start gap-2">
                    <AlertTriangle className="size-4 text-[var(--warning)] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      {result.error && <div className="text-[var(--danger)] font-medium">{result.error}</div>}
                      {result.warnings.slice(0, 3).map((w, i) => <div key={i} className="text-muted-foreground">{w}</div>)}
                      {result.warnings.length > 3 && <div className="text-muted-foreground">+{result.warnings.length - 3} more</div>}
                    </div>
                  </div>
                )}
                <div className="glass p-4 grid md:grid-cols-[auto_1fr] gap-4 items-start">
                  <div className="flex flex-col items-center gap-2">
                    <ChessBoard fen={active?.fen} size={320} />
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <Button variant="ghost" size="icon" onClick={() => setActiveIdx(i => Math.max(0, i - 1))}><ChevronLeft className="size-4" /></Button>
                      <span>{activeIdx + 1} / {result.moves.length}</span>
                      <Button variant="ghost" size="icon" onClick={() => setActiveIdx(i => Math.min(result.moves.length - 1, i + 1))}><ChevronRight className="size-4" /></Button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("an_eval")}</div>
                      <EvalChart moves={result.moves} activePly={active?.ply} onSelect={(p) => setActiveIdx(p - 1)} />
                    </div>
                    {summary && <SummaryBar moves={result.moves} />}
                  </div>
                </div>

                {active?.reviewed && (
                  <div className="glass p-4 space-y-1">
                    <div className={`text-lg font-bold ${CLASS_COLOR[active.classification]}`}>
                      {CLASS_META[active.classification].icon} {lang === "id" ? CLASS_META[active.classification].id : CLASS_META[active.classification].en}
                      <span className="ml-2 font-mono text-foreground">{Math.ceil(active.ply / 2)}{active.color === "w" ? ". " : "… "}{active.san}</span>
                    </div>
                    <div className="text-sm font-mono text-muted-foreground">
                      {lang === "id" ? "Evaluasi" : "Evaluation"}: {fmtEval(active.evalBefore)} → {fmtEval(active.evalCp)}
                      {" · "}CPL {active.cpl} · {lang === "id" ? "Akurasi" : "Accuracy"} {active.accuracy}%
                    </div>
                    {!active.isBest && active.bestSan && active.classification !== "book" && (
                      <div className="text-sm">{lang === "id" ? "Langkah terbaik" : "Best move"}: <span className="font-mono font-semibold text-[var(--success)]">{active.bestSan}</span></div>
                    )}
                    {active.explanation && <div className="text-sm text-muted-foreground">{active.explanation}</div>}
                  </div>
                )}

                {summary && (
                  <div className="glass p-4 space-y-3">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Game Review</div>
                    <div className="grid grid-cols-2 gap-3">
                      {(["w", "b"] as const).map((c) => (
                        <div key={c} className="rounded border border-border p-3">
                          <div className="text-xs text-muted-foreground">{c === "w" ? ((result.headers.White && result.headers.White !== "?" ? result.headers.White : "") || (lang === "id" ? "Putih" : "White")) : ((result.headers.Black && result.headers.Black !== "?" ? result.headers.Black : "") || (lang === "id" ? "Hitam" : "Black"))}</div>
                          <div className="text-2xl font-bold font-mono">{summary.accuracy[c]}%</div>
                          <div className="mt-1 space-y-0.5 text-xs font-mono">
                            {(Object.keys(CLASS_META) as MoveClass[]).map((k) => (summary.counts[c][k] ? (
                              <div key={k} className={`flex justify-between ${CLASS_COLOR[k]}`}><span>{lang === "id" ? CLASS_META[k].id : CLASS_META[k].en}</span><span>{summary.counts[c][k]}</span></div>
                            ) : null))}
                          </div>
                        </div>
                      ))}
                    </div>
                    {summary.keyMoments.length > 0 && (
                      <div>
                        <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{lang === "id" ? "Momen Kunci" : "Key Moments"}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {summary.keyMoments.map((i) => { const m = result.moves[i]; return (
                            <button key={i} onClick={() => setActiveIdx(i)} className={`text-xs font-mono px-2 py-1 rounded border border-border ${CLASS_COLOR[m.classification]}`}>
                              {Math.ceil(m.ply / 2)}{m.color === "w" ? "." : "…"} {m.san} {CLASS_META[m.classification].icon}
                            </button>); })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="glass p-4">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{t("an_moves")}</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-80 overflow-auto font-mono text-xs">
                    {result.moves.map((m, i) => (
                      <button
                        key={m.ply}
                        onClick={() => setActiveIdx(i)}
                        className={`flex items-center gap-2 text-left px-2 py-1 rounded hover:bg-secondary/60 ${i === activeIdx ? "bg-secondary" : ""}`}
                      >
                        <span className="text-muted-foreground w-8">{Math.ceil(m.ply / 2)}{m.color === "w" ? "." : "…"}</span>
                        <span className="w-14 font-semibold">{m.san}</span>
                        {m.reviewed ? (
                          <span className={`${CLASS_COLOR[m.classification]} flex-1`}>{CLASS_META[m.classification].icon} {lang === "id" ? CLASS_META[m.classification].id : CLASS_META[m.classification].en}</span>
                        ) : <span className="flex-1 text-muted-foreground">{refining ? "…" : ""}</span>}
                        {m.reviewed && <span className="text-muted-foreground">{fmtEval(m.evalCp)}</span>}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="glass p-5">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                    <Sparkles className="size-3 text-[var(--cyan)]" /> {t("an_review")}
                  </div>
                  {analyzing && !review ? (
                    <div className="text-sm text-muted-foreground">{t("an_running")}</div>
                  ) : review ? (
                    <div className="prose prose-invert prose-sm max-w-none whitespace-pre-wrap text-sm leading-relaxed">{review}</div>
                  ) : (
                    <div className="text-sm text-muted-foreground">{t("empty")}</div>
                  )}
                </div>

                <details className="glass p-4 group" open>
                  <summary className="cursor-pointer text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1 list-none">
                    <BookOpen className="size-3 text-[var(--cyan)]" /> {lang === "id" ? "Legenda Akurasi" : "Accuracy Glossary"}
                    <span className="ml-auto text-[10px] opacity-60 group-open:hidden">tampilkan</span>
                    <span className="ml-auto text-[10px] opacity-60 hidden group-open:inline">sembunyikan</span>
                  </summary>
                  <div className="mt-3"><AccuracyGlossary /></div>
                </details>
              </>
            ) : (
              <div className="space-y-4">
                <div className="glass p-10 text-center text-muted-foreground">
                  {lang === "id" ? "Tempel PGN dan klik Jalankan Analisis untuk memulai." : "Paste a PGN and click Run Analysis to start."}
                </div>
                <AccuracyGlossary />
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function countByClass(moves: AnalyzedMove[]) {
  const out: Record<string, number> = {};
  for (const m of moves) out[m.classification] = (out[m.classification] || 0) + 1;
  return out;
}

function SummaryBar({ moves }: { moves: AnalyzedMove[] }) {
  const counts = countByClass(moves);
  const order: MoveClass[] = ["brilliant", "great", "best", "excellent", "good", "book", "inaccuracy", "mistake", "blunder"];
  return (
    <div className="flex flex-wrap gap-1.5 text-xs font-mono">
      {order.map((c) => (
        <span key={c} className={`px-2 py-1 rounded-full border border-border bg-secondary/40 ${CLASS_COLOR[c]}`}>
          {c} · {counts[c] || 0}
        </span>
      ))}
    </div>
  );
}
