import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { TierGuard } from "@/components/TierGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useState } from "react";
import { Chess } from "chess.js";
import { InteractiveBoard, type LegalMove } from "@/lib/chess/interactive-board";
import { Maximize2, BookOpen, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/study")({ component: StudyPage });

function StudyPage() {
  const { lang } = useI18n();
  const [pgn, setPgn] = useState("");
  const [chess] = useState(() => new Chess());
  const [fen, setFen] = useState(chess.fen());
  const [history, setHistory] = useState<string[]>([]);
  const [ptr, setPtr] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  function load() {
    try {
      const c = new Chess(); c.loadPgn(pgn.trim(), { strict: false });
      const h = c.history();
      setHistory(h); setPtr(h.length);
      setFen(c.fen());
    } catch (e: any) { alert(e?.message); }
  }
  function step(delta: number) {
    const next = Math.max(0, Math.min(history.length, ptr + delta));
    const c = new Chess(); for (let i = 0; i < next; i++) c.move(history[i]);
    setFen(c.fen()); setPtr(next);
  }
  function reset() { const c = new Chess(); setFen(c.fen()); setHistory([]); setPtr(0); setPgn(""); }
  function onMove(mv: LegalMove): boolean {
    const c = new Chess(fen);
    try { c.move({ from: mv.from, to: mv.to, promotion: mv.promotion ?? "q" } as any); }
    catch { return false; }
    const san = c.history().slice(-1)[0];
    setFen(c.fen());
    setHistory(h => { const trimmed = h.slice(0, ptr); return [...trimmed, san]; });
    setPtr(p => p + 1);
    return true;
  }

  return (
    <AppShell>
      <TierGuard min="bronze" featureName="Study Mode">
      <div className={fullscreen ? "fixed inset-0 z-50 bg-background p-4 overflow-auto" : "mx-auto max-w-7xl px-4 sm:px-6 py-10"}>
        <header className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2"><BookOpen className="size-7 text-[var(--cyan)]" /> Study Mode</h1>
            <p className="text-muted-foreground text-sm">{lang==="id"?"Telusuri repertoar layar penuh, eksplor variasi.":"Walk repertoires fullscreen, explore variations."}</p>
          </div>
          <Button variant="outline" onClick={() => setFullscreen(f => !f)}>
            <Maximize2 className="size-4" /> {fullscreen ? (lang==="id"?"Tutup":"Exit") : (lang==="id"?"Layar penuh":"Fullscreen")}
          </Button>
        </header>

        <div className="grid lg:grid-cols-[1fr_auto] gap-6">
          <div className="space-y-3">
            <textarea value={pgn} onChange={e => setPgn(e.target.value)} rows={3}
              placeholder={lang==="id"?"Tempel PGN repertoire di sini…":"Paste repertoire PGN here…"}
              className="w-full bg-input/40 border border-border rounded p-3 text-sm font-mono" />
            <div className="flex gap-2">
              <Button onClick={load}>{lang==="id"?"Muat":"Load"}</Button>
              <Button variant="ghost" onClick={reset}><RotateCcw className="size-4" /></Button>
            </div>
            <div className="glass p-3 max-h-60 overflow-auto">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{lang==="id"?"Garis utama":"Main line"}</div>
              <div className="flex flex-wrap gap-x-2 text-sm font-mono">
                {history.map((m, i) => (
                  <button key={i} onClick={() => { const c = new Chess(); for (let j = 0; j <= i; j++) c.move(history[j]); setFen(c.fen()); setPtr(i+1); }}
                    className={`px-1.5 rounded ${ptr === i+1 ? "bg-[var(--cyan)]/20 text-[var(--cyan)]" : "hover:bg-secondary/50"}`}>
                    {i % 2 === 0 && <span className="text-muted-foreground mr-0.5">{Math.floor(i/2)+1}.</span>}{m}
                  </button>
                ))}
                {history.length === 0 && <span className="text-xs text-muted-foreground">{lang==="id"?"Belum ada langkah.":"No moves yet."}</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center gap-3">
            <InteractiveBoard fen={fen} size={fullscreen ? 600 : 480} flipped={false} playerSide={(fen.split(" ")[1] as "w"|"b") || "w"} onMove={onMove} />
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => step(-1)}><ChevronLeft className="size-4" /></Button>
              <span className="font-mono text-sm text-muted-foreground self-center">{ptr}/{history.length}</span>
              <Button variant="outline" size="sm" onClick={() => step(1)}><ChevronRight className="size-4" /></Button>
            </div>
          </div>
        </div>
      </div>
      </TierGuard>
    </AppShell>
  );
}
