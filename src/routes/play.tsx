import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { InteractiveBoard, type LegalMove } from "@/lib/chess/interactive-board";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getEngine, disposeEngine } from "@/lib/chess/stockfish";
import { Loader2, Pause, Play, RotateCcw, Swords, Timer, Trophy } from "lucide-react";
import { toast } from "sonner";
import { detectOpening, formatOpening } from "@/lib/chess/openings";
import { ReplayActions } from "@/components/ReplayActions";
import { submitLeaderboard, type LbCategory } from "@/lib/chess/leaderboard";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/play")({ component: PlayPage });

type TimeMode = { id: string; label: string; base: number; inc: number; ratingTarget: number };
const MODES: TimeMode[] = [
  { id: "bullet", label: "Bullet 1+0", base: 60, inc: 0, ratingTarget: 1700 },
  { id: "blitz", label: "Blitz 3+0", base: 180, inc: 0, ratingTarget: 1500 },
  { id: "blitz5", label: "Blitz 5+3", base: 300, inc: 3, ratingTarget: 1600 },
  { id: "rapid", label: "Rapid 10+0", base: 600, inc: 0, ratingTarget: 1400 },
  { id: "classical", label: "Classical 30+0", base: 1800, inc: 0, ratingTarget: 1800 },
];

const BOT_OPENINGS: Record<string, { name: string; line: string[] }> = {
  italian:  { name: "Italian Game",   line: ["e2e4","e7e5","g1f3","b8c6","f1c4"] },
  spanish:  { name: "Ruy López",      line: ["e2e4","e7e5","g1f3","b8c6","f1b5"] },
  sicilian: { name: "Sicilian Najdorf", line: ["e2e4","c7c5","g1f3","d7d6","d2d4","c5d4","f3d4","g8f6","b1c3","a7a6"] },
  french:   { name: "French Defense", line: ["e2e4","e7e6","d2d4","d7d5"] },
  london:   { name: "London System",  line: ["d2d4","d7d5","c1f4"] },
  freestyle:{ name: "No book",        line: [] },
};

function fmt(s: number) { const m = Math.floor(s/60); const ss = Math.max(0, Math.floor(s%60)); return `${m}:${ss.toString().padStart(2,"0")}`; }

function PlayPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [submittedOver, setSubmittedOver] = useState<string | null>(null);
  const [mode, setMode] = useState<TimeMode>(MODES[1]);
  const [botRating, setBotRating] = useState(1500);
  const [opening, setOpening] = useState<keyof typeof BOT_OPENINGS>("freestyle");
  const [playerColor, setPlayerColor] = useState<"w"|"b">("w");
  const [chess, setChess] = useState<Chess>(() => new Chess());
  const [fen, setFen] = useState(new Chess().fen());
  const [history, setHistory] = useState<string[]>([]);
  const [whiteTime, setWhiteTime] = useState(mode.base);
  const [blackTime, setBlackTime] = useState(mode.base);
  const [running, setRunning] = useState(false);
  const [engineLoading, setEngineLoading] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const bookPlyRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  // Timer
  useEffect(() => {
    if (!running || over) return;
    const id = setInterval(() => {
      const now = Date.now();
      const dt = lastTickRef.current ? (now - lastTickRef.current) / 1000 : 0.1;
      lastTickRef.current = now;
      if (chess.turn() === "w") setWhiteTime((s) => Math.max(0, s - dt));
      else setBlackTime((s) => Math.max(0, s - dt));
    }, 100);
    return () => { clearInterval(id); lastTickRef.current = null; };
  }, [running, chess, over]);

  useEffect(() => {
    if (running && (whiteTime <= 0 || blackTime <= 0)) {
      setOver(whiteTime <= 0 ? (lang==="id"?"Waktu putih habis — Hitam menang":"White flagged — Black wins")
                              : (lang==="id"?"Waktu hitam habis — Putih menang":"Black flagged — White wins"));
      setRunning(false);
    }
  }, [whiteTime, blackTime, running, lang]);

  const isBotTurn = useCallback(() => chess.turn() !== playerColor, [chess, playerColor]);

  // Bot move trigger
  useEffect(() => {
    if (!running || over) return;
    if (!isBotTurn()) return;
    let cancelled = false;
    (async () => {
      // Book moves first
      const book = BOT_OPENINGS[opening].line;
      if (bookPlyRef.current < book.length) {
        const uci = book[bookPlyRef.current];
        const mv = tryUci(chess, uci);
        if (mv) {
          bookPlyRef.current++;
          applyAfterMove(mv.san);
          return;
        }
      }
      setThinking(true);
      try {
        const fenAtStart = chess.fen();
        const sf = await getEngine();
        sf.setRating(botRating);
        // Movetime scales with time control
        const mt = mode.base <= 60 ? 400 : mode.base <= 180 ? 800 : 1500;
        const uci = await sf.bestMove(chess.fen(), { movetime: mt });
        if (cancelled) return;
        if (!uci) throw new Error("No move from engine");
        if (chess.fen() !== fenAtStart) return;
        const mv = tryUci(chess, uci);
        if (mv) applyAfterMove(mv.san);
      } catch (e: any) {
        toast.error(e?.message || "Engine failed");
      } finally {
        if (!cancelled) setThinking(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, running, over]);

  function applyAfterMove(san: string) {
    // Add increment to side that just moved
    const moverWas = chess.turn() === "w" ? "b" : "w"; // we just updated chess, but state lag — re-derive from current state
    const moverFromFen = fen.split(" ")[1] === "w" ? "w" : "b";
    if (mode.inc > 0) {
      if (moverFromFen === "w") setWhiteTime((s) => s + mode.inc);
      else setBlackTime((s) => s + mode.inc);
    }
    setFen(chess.fen());
    setHistory((h) => [...h, san]);
    if (chess.isGameOver()) {
      const msg = chess.isCheckmate()
        ? (chess.turn() === "w" ? (lang==="id"?"Skakmat — Hitam menang":"Checkmate — Black wins") : (lang==="id"?"Skakmat — Putih menang":"Checkmate — White wins"))
        : (lang==="id"?"Remis":"Draw");
      setOver(msg); setRunning(false);
    }
    // suppress unused warning
    void moverWas;
  }

  function onPlayerMove(mv: LegalMove): boolean {
    if (!running || over) return false;
    if (chess.turn() !== playerColor) return false;
    try { chess.move({ from: mv.from, to: mv.to, promotion: mv.promotion ?? "q" } as any); }
    catch { return false; }
    const san = chess.history().slice(-1)[0];
    applyAfterMove(san);
    return true;
  }

  function reset() {
    const c = new Chess();
    setChess(c); setFen(c.fen()); setHistory([]);
    setWhiteTime(mode.base); setBlackTime(mode.base);
    setOver(null); setRunning(false); bookPlyRef.current = 0;
  }
  function start() {
    reset();
    setTimeout(() => setRunning(true), 50);
    setEngineLoading(true);
    getEngine().then(() => setEngineLoading(false)).catch(() => setEngineLoading(false));
  }

  useEffect(() => () => disposeEngine(), []);

  // Decide outcome score for leaderboard
  useEffect(() => {
    if (!over || !user) return;
    const sig = `${mode.id}-${history.length}-${over}`;
    if (submittedOver === sig) return;
    setSubmittedOver(sig);
    (async () => {
      const { data: prof } = await supabase.from("profiles").select("username").eq("user_id", user.id).maybeSingle();
      const username = prof?.username || user.email?.split("@")[0] || "player";
      const youWon = /Putih menang|White wins/.test(over) ? playerColor === "w" : /Hitam menang|Black wins/.test(over) ? playerColor === "b" : false;
      const draw = /Remis|Draw/.test(over);
      const score = youWon ? 3 : draw ? 1 : 0;
      const cat = (mode.id === "blitz5" ? "blitz" : mode.id) as LbCategory;
      const r = await submitLeaderboard({ userId: user.id, username, category: cat, score, streak: youWon ? 1 : 0, rating: botRating, meta: { mode: mode.id, opening, color: playerColor, moves: history.length } });
      if (r.ok && youWon) toast.success(lang==="id"?"Skor masuk leaderboard!":"Score posted to leaderboard!");
    })();
  }, [over, user, mode.id, history.length, playerColor, botRating, opening, submittedOver, lang]);

  const detected = useMemo(() => detectOpening(history), [history]);
  const inBook = detected ? detected.ply === history.length : false;

  const movePairs = useMemo(() => {
    const out: { num: number; w?: string; b?: string }[] = [];
    history.forEach((m, i) => {
      const num = Math.floor(i / 2) + 1;
      if (i % 2 === 0) out.push({ num, w: m });
      else out[out.length - 1].b = m;
    });
    return out;
  }, [history]);

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Swords className="size-7 text-[var(--cyan)]" /> {lang==="id"?"Bermain vs Bot":"Play vs Bot"}</h1>
            <p className="text-muted-foreground mt-1">{lang==="id"?"Bullet · Blitz · Rapid · Classical. Bot Stockfish dengan rating & repertoire diatur.":"Bullet · Blitz · Rapid · Classical. Stockfish bot with rating & repertoire."}</p>
          </div>
        </header>

        <div className="grid lg:grid-cols-[auto_1fr] gap-6">
          {/* Sidebar config */}
          <div className="glass p-5 space-y-4 lg:w-72">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{lang==="id"?"Mode Waktu":"Time Mode"}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {MODES.map((m) => (
                  <button key={m.id} onClick={() => { setMode(m); setBotRating(m.ratingTarget); reset(); }}
                    className={`text-xs px-2 py-1.5 rounded border ${mode.id === m.id ? "border-[var(--cyan)] bg-secondary text-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1 flex items-center justify-between">
                <span>{lang==="id"?"Rating Bot":"Bot Rating"}</span><span className="font-mono text-[var(--cyan)]">{botRating}</span>
              </div>
              <input type="range" min={800} max={2800} step={50} value={botRating} onChange={(e) => setBotRating(+e.target.value)} className="w-full accent-[var(--cyan)]" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{lang==="id"?"Repertoire Pembukaan":"Opening Repertoire"}</div>
              <select value={opening} onChange={(e) => setOpening(e.target.value as any)} className="w-full bg-input/40 border border-border rounded px-2 py-1.5 text-sm">
                {Object.entries(BOT_OPENINGS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{lang==="id"?"Warna Anda":"Your Color"}</div>
              <div className="flex gap-1.5">
                {(["w","b"] as const).map((c) => (
                  <button key={c} onClick={() => { setPlayerColor(c); reset(); }}
                    className={`flex-1 text-xs px-2 py-1.5 rounded border ${playerColor === c ? "border-[var(--cyan)] bg-secondary" : "border-border text-muted-foreground"}`}>
                    {c === "w" ? (lang==="id"?"Putih":"White") : (lang==="id"?"Hitam":"Black")}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              {!running ? (
                <Button onClick={start} className="flex-1 bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
                  <Play className="size-4" /> {lang==="id"?"Mulai":"Start"}
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setRunning(false)} className="flex-1"><Pause className="size-4" /> {lang==="id"?"Jeda":"Pause"}</Button>
              )}
              <Button variant="ghost" onClick={reset}><RotateCcw className="size-4" /></Button>
            </div>
            {engineLoading && <div className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="size-3 animate-spin" /> {lang==="id"?"Memuat engine…":"Loading engine…"}</div>}
          </div>

          {/* Board */}
          <div className="grid md:grid-cols-[auto_1fr] gap-6 items-start">
            <div className="flex flex-col items-center gap-3">
              <Clock active={running && chess.turn() !== playerColor && !over} side={playerColor === "w" ? "b" : "w"} time={playerColor === "w" ? blackTime : whiteTime} label={`Bot (${botRating})`} />
              <InteractiveBoard fen={fen} size={420} flipped={playerColor === "b"} playerSide={playerColor} onMove={onPlayerMove} />
              <Clock active={running && chess.turn() === playerColor && !over} side={playerColor} time={playerColor === "w" ? whiteTime : blackTime} label={lang==="id"?"Anda":"You"} />
            </div>

            <div className="space-y-4">
              <div className="glass p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{lang==="id"?"Status":"Status"}</div>
                  {thinking && <span className="text-xs text-[var(--cyan)] flex items-center gap-1"><Loader2 className="size-3 animate-spin" /> {lang==="id"?"Bot berpikir":"Bot thinking"}</span>}
                </div>
                {over ? (
                  <div className="text-lg font-bold flex items-center gap-2"><Trophy className="size-5 text-[var(--magenta)]" /> {over}</div>
                ) : (
                  <div className="text-sm">{lang==="id"?"Giliran:":"Turn:"} <span className="font-bold">{chess.turn() === playerColor ? (lang==="id"?"Anda":"You") : "Bot"}</span></div>
                )}
                <div className="mt-3 border-t border-border pt-3">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                    {lang==="id"?"Pembukaan":"Opening"}
                    {detected && <span className="font-mono text-[var(--cyan)]">{detected.eco}</span>}
                    {detected && !inBook && <span className="normal-case tracking-normal">· {lang==="id"?"keluar buku":"out of book"}</span>}
                  </div>
                  <div className="text-sm font-semibold mt-0.5">{detected ? formatOpening(detected) : <span className="text-muted-foreground font-normal">—</span>}</div>
                </div>
                <div className="text-xs text-muted-foreground mt-2 font-mono">{lang==="id"?"Repertoire bot":"Bot repertoire"}: {BOT_OPENINGS[opening].name} · book ply {bookPlyRef.current}/{BOT_OPENINGS[opening].line.length}</div>
                <div className="mt-3"><ReplayActions
                  meta={{ event: `VchessAI Play · ${mode.label}`, white: playerColor === "w" ? (user?.email?.split("@")[0] || "You") : `Bot ${botRating}`, black: playerColor === "b" ? (user?.email?.split("@")[0] || "You") : `Bot ${botRating}`, result: over ? (/(White wins|Putih menang)/.test(over) ? "1-0" : /(Black wins|Hitam menang)/.test(over) ? "0-1" : "1/2-1/2") : "*" }}
                  moves={history}
                  source="play"
                  disabled={history.length === 0}
                /></div>
              </div>
              <div className="glass p-4 max-h-80 overflow-auto">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{lang==="id"?"Daftar Langkah":"Move List"}</div>
                <div className="grid grid-cols-[auto_1fr_1fr] gap-x-3 gap-y-0.5 font-mono text-sm">
                  {movePairs.map(p => (
                    <div key={p.num} className="contents">
                      <div className="text-muted-foreground">{p.num}.</div>
                      <div>{p.w}</div>
                      <div>{p.b ?? ""}</div>
                    </div>
                  ))}
                  {movePairs.length === 0 && <div className="col-span-3 text-xs text-muted-foreground">{lang==="id"?"Belum ada langkah.":"No moves yet."}</div>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Clock({ side, time, label, active }: { side: "w"|"b"; time: number; label: string; active: boolean }) {
  const low = time < 30;
  return (
    <div className={`glass px-4 py-2 flex items-center gap-3 w-[420px] justify-between ${active ? "ring-1 ring-[var(--cyan)]" : ""}`}>
      <div className="text-xs text-muted-foreground"><span className={`inline-block w-2.5 h-2.5 rounded-full mr-1 ${side === "w" ? "bg-white" : "bg-zinc-900 ring-1 ring-zinc-600"}`}></span>{label}</div>
      <div className={`font-mono text-2xl tabular-nums flex items-center gap-1.5 ${low ? "text-[var(--danger)]" : ""}`}><Timer className="size-4 opacity-60" /> {fmt(time)}</div>
    </div>
  );
}

function tryUci(c: Chess, uci: string) {
  try {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promo = uci.length > 4 ? uci.slice(4) : undefined;
    return c.move({ from, to, promotion: promo as any });
  } catch { return null; }
}
