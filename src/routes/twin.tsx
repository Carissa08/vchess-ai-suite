import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { InteractiveBoard, type LegalMove } from "@/lib/chess/interactive-board";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { Chess } from "chess.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchChessComRecent, fetchChessComStats, fetchLichessRecent, fetchLichessStats, type PlatformStats, type RecentGame } from "@/lib/chess/apis";
import { computeInsights, dominantOpeningUci, type Insights } from "@/lib/chess/insights";
import { getEngine, disposeEngine } from "@/lib/chess/stockfish";
import { Bot, Brain, Copy, Loader2, Play, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { ReplayActions } from "@/components/ReplayActions";
import { TierGuard } from "@/components/TierGuard";

export const Route = createFileRoute("/twin")({ component: TwinPage });

function TwinPage() {
  const { lang } = useI18n();
  const [platform, setPlatform] = useState<"chesscom"|"lichess">("chesscom");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [games, setGames] = useState<RecentGame[]>([]);
  const [insights, setInsights] = useState<Insights | null>(null);
  const [playerColor, setPlayerColor] = useState<"w"|"b">("w");
  const [chess] = useState(() => new Chess());
  const [fen, setFen] = useState(chess.fen());
  const [history, setHistory] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const bookRef = useRef<string[]>([]);
  const bookPlyRef = useRef(0);

  async function clone() {
    if (!username) { toast.error(lang==="id"?"Isi username":"Enter username"); return; }
    setLoading(true);
    try {
      const stFn = platform === "chesscom" ? fetchChessComStats : fetchLichessStats;
      const gFn = platform === "chesscom" ? fetchChessComRecent : fetchLichessRecent;
      const [st, gs] = await Promise.all([stFn(username), gFn(username, 2)]);
      setStats(st); setGames(gs);
      setInsights(computeInsights(gs, username));
      toast.success(lang==="id"?`Klon ${username} siap`:`Clone of ${username} ready`);
    } catch (e: any) { toast.error(e?.message || "Failed"); }
    finally { setLoading(false); }
  }

  const cloneColor = playerColor === "w" ? "b" : "w";
  const cloneRating = stats?.ratings.blitz || stats?.ratings.rapid || stats?.ratings.bullet || 1500;

  function reset() {
    chess.reset(); setFen(chess.fen()); setHistory([]); setOver(null); setRunning(false);
    bookRef.current = insights ? dominantOpeningUci(games, cloneColor, username) : [];
    bookPlyRef.current = 0;
  }
  function start() {
    reset();
    bookRef.current = dominantOpeningUci(games, cloneColor, username);
    bookPlyRef.current = 0;
    setRunning(true);
  }

  // Clone move
  useEffect(() => {
    if (!running || over) return;
    if (chess.turn() === playerColor) return;
    let cancelled = false;
    (async () => {
      // Book from opponent's dominant repertoire
      if (bookPlyRef.current < bookRef.current.length) {
        const uci = bookRef.current[bookPlyRef.current];
        const mv = tryUci(chess, uci);
        if (mv) {
          bookPlyRef.current++;
          setFen(chess.fen()); setHistory((h) => [...h, mv.san]);
          if (chess.isGameOver()) finishGame();
          return;
        }
        bookPlyRef.current = bookRef.current.length; // book broke, fall through
      }
      setThinking(true);
      try {
        const sf = await getEngine();
        sf.setRating(cloneRating);
        const mt = 800;
        const uci = await sf.bestMove(chess.fen(), { movetime: mt });
        if (cancelled || !uci) return;
        const mv = tryUci(chess, uci);
        if (mv) { setFen(chess.fen()); setHistory((h) => [...h, mv.san]); if (chess.isGameOver()) finishGame(); }
      } catch (e: any) { toast.error(e?.message || "Engine failed"); }
      finally { if (!cancelled) setThinking(false); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, running, over]);

  function finishGame() {
    setOver(chess.isCheckmate() ? (chess.turn() === "w" ? (lang==="id"?"Skakmat — Hitam menang":"Checkmate — Black wins") : (lang==="id"?"Skakmat — Putih menang":"Checkmate — White wins")) : (lang==="id"?"Remis":"Draw"));
    setRunning(false);
  }

  const onPlayerMove = useCallback((mv: LegalMove): boolean => {
    if (!running || over || chess.turn() !== playerColor) return false;
    try { chess.move({ from: mv.from, to: mv.to, promotion: mv.promotion ?? "q" } as any); }
    catch { return false; }
    setFen(chess.fen()); setHistory((h) => [...h, chess.history().slice(-1)[0]]);
    if (chess.isGameOver()) finishGame();
    return true;
  }, [chess, playerColor, running, over]);

  useEffect(() => () => disposeEngine(), []);

  const styleMatch = insights ? Math.round(60 + (insights.consistency / 5)) : 0;
  const openingCoverage = insights ? Math.round(((insights.whiteRepertoire.length + insights.blackRepertoire.length) / 12) * 100) : 0;
  const tacticalCloning = insights ? Math.min(100, insights.tactical + 20) : 0;

  return (
    <AppShell>
      <TierGuard min="gold" featureName="Twin Bot">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Bot className="size-7 text-[var(--cyan)]" /> {lang==="id"?"Latih Kembaran AI Lawanmu":"Train vs Opponent's AI Twin"}</h1>
          <p className="text-muted-foreground mt-1">{lang==="id"?"Masukkan username lawan — kami klon gaya bermain, opening repertoire, dan kebiasaan taktisnya untuk dilatih.":"Enter your opponent's username — we clone their style, opening repertoire, and tactical habits for sparring."}</p>
        </header>

        <div className="glass p-5 flex flex-wrap items-end gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Platform</div>
            <select value={platform} onChange={(e) => setPlatform(e.target.value as any)} className="bg-input/40 border border-border rounded px-2 py-1.5 text-sm">
              <option value="chesscom">Chess.com</option>
              <option value="lichess">Lichess</option>
            </select>
          </div>
          <div className="flex-1 min-w-[200px]">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{lang==="id"?"Username Lawan":"Opponent Username"}</div>
            <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="hikaru" className="bg-input/40" />
          </div>
          <Button onClick={clone} disabled={loading} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
            {loading ? <><Loader2 className="size-4 animate-spin" /> {lang==="id"?"Mengklon…":"Cloning…"}</> : <><Copy className="size-4" /> {lang==="id"?"Klon Lawan":"Clone Opponent"}</>}
          </Button>
        </div>

        {insights && (
          <div className="grid md:grid-cols-3 gap-3">
            <ScorePill label="Style Match" value={styleMatch} color="cyan" />
            <ScorePill label="Opening Coverage" value={openingCoverage} color="magenta" />
            <ScorePill label="Tactical Cloning" value={tacticalCloning} color="violet" />
          </div>
        )}

        {insights && (
          <div className="grid lg:grid-cols-[auto_1fr] gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs">
                {(["w","b"] as const).map(c => (
                  <button key={c} onClick={() => { setPlayerColor(c); reset(); }}
                    className={`px-3 py-1.5 rounded border ${playerColor === c ? "border-[var(--cyan)] bg-secondary" : "border-border text-muted-foreground"}`}>
                    {lang==="id"?"Anda main":"You play"} {c === "w" ? (lang==="id"?"Putih":"White") : (lang==="id"?"Hitam":"Black")}
                  </button>
                ))}
              </div>
              <InteractiveBoard fen={fen} size={420} flipped={playerColor === "b"} playerSide={playerColor} onMove={onPlayerMove} />
              <div className="flex gap-2">
                {!running ? (
                  <Button onClick={start} className="flex-1 bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)] text-background border-0"><Play className="size-4" /> {lang==="id"?"Mulai Sparring":"Start Sparring"}</Button>
                ) : (
                  <Button variant="outline" onClick={reset} className="flex-1"><RotateCcw className="size-4" /> {lang==="id"?"Reset":"Reset"}</Button>
                )}
              </div>
              {thinking && <div className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="size-3 animate-spin" /> {lang==="id"?`Klon ${username} berpikir…`:`${username}-clone thinking…`}</div>}
              {over && <div className="glass p-3 text-center font-bold">{over}</div>}
            </div>
            <div className="space-y-4">
              <div className="glass p-5">
                <div className="flex items-center gap-2 text-sm mb-2"><Sparkles className="size-4 text-[var(--cyan)]" /> <span className="font-bold">{lang==="id"?"Profil Klon":"Clone Profile"}</span></div>
                <div className="text-xs text-muted-foreground">Rating: <span className="text-[var(--cyan)] font-mono">{cloneRating}</span> · Games sampled: <span className="font-mono">{games.length}</span></div>
                <div className="text-xs text-muted-foreground mt-1">Tilt {insights.tilt} · Consistency {insights.consistency} · Tactical {insights.tactical}</div>
                <div className="text-xs text-muted-foreground mt-1">Book line forced: <span className="font-mono text-foreground">{bookRef.current.slice(0,4).join(" ") || "—"}</span></div>
                <div className="mt-3"><ReplayActions
                  meta={{ event: `VchessAI Twin · ${username}-clone`, white: playerColor === "w" ? "You" : `${username}-clone`, black: playerColor === "b" ? "You" : `${username}-clone`, result: over ? (/(White wins|Putih menang)/.test(over) ? "1-0" : /(Black wins|Hitam menang)/.test(over) ? "0-1" : "1/2-1/2") : "*" }}
                  moves={history}
                  source="twin"
                  disabled={history.length === 0}
                /></div>
              </div>
              <div className="glass p-5">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{lang==="id"?"Opening Repertoire Lawan":"Opponent's Opening Repertoire"} ({cloneColor === "w" ? (lang==="id"?"sbg Putih":"as White") : (lang==="id"?"sbg Hitam":"as Black")})</div>
                <div className="space-y-1 text-xs">
                  {(cloneColor === "w" ? insights.whiteRepertoire : insights.blackRepertoire).map(r => (
                    <div key={r.line} className="flex justify-between font-mono">
                      <span className="truncate">{r.line}</span>
                      <span className="text-muted-foreground">{r.count}× · {Math.round(r.wins/Math.max(1,r.count)*100)}% W</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="glass p-4 max-h-48 overflow-auto">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{lang==="id"?"Daftar Langkah":"Move List"}</div>
                <div className="font-mono text-xs whitespace-pre-wrap">
                  {history.map((m, i) => `${i%2===0?`${Math.floor(i/2)+1}. `:""}${m} `).join("")}
                </div>
              </div>
            </div>
          </div>
        )}

        {!insights && (
          <div className="glass p-10 text-center text-muted-foreground">
            <Brain className="size-10 mx-auto mb-3 text-[var(--violet)]" />
            {lang==="id"?"Masukkan username untuk mengklon gaya bermain.":"Enter a username to clone their playing style."}
          </div>
        )}
      </div>
      </TierGuard>
    </AppShell>
  );
}

function ScorePill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="glass p-4">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="flex items-end gap-2 mt-1">
        <div className="text-3xl font-black" style={{ color: `var(--${color})` }}>{value}</div>
        <div className="text-xs text-muted-foreground mb-1">/100</div>
      </div>
      <div className="h-1.5 mt-2 rounded-full bg-secondary overflow-hidden">
        <div className="h-full" style={{ width: `${value}%`, background: `var(--${color})` }} />
      </div>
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
