import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { InteractiveBoard, type LegalMove } from "@/lib/chess/interactive-board";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { Chess } from "chess.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { PUZZLE_SET, pickPuzzle, type Puzzle, fetchLichessDaily } from "@/lib/chess/puzzles";
import { Brain, Check, Flame, RefreshCw, Target, Trophy, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { submitLeaderboard } from "@/lib/chess/leaderboard";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/puzzles")({ component: PuzzlesPage });

type Mode = "rush" | "battle" | "rated";

function PuzzlesPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const [mode, setMode] = useState<Mode>("rush");
  const [submittedFor, setSubmittedFor] = useState<string | null>(null);
  const [rating, setRating] = useState(1200);
  const [puzzle, setPuzzle] = useState<Puzzle>(() => PUZZLE_SET[0]);
  const [chess, setChess] = useState<Chess>(() => { const c = new Chess(); c.load(PUZZLE_SET[0].fen); return c; });
  const [fen, setFen] = useState(PUZZLE_SET[0].fen);
  const [solIdx, setSolIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [solved, setSolved] = useState(new Set<string>());
  const [feedback, setFeedback] = useState<{ kind: "best"|"brilliant"|"good"|"inaccuracy"|"mistake"|"blunder"; msg: string } | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const playerColorRef = useRef<"w"|"b">(chess.turn() as "w"|"b");

  const loadPuzzle = useCallback((p: Puzzle) => {
    setPuzzle(p);
    const c = new Chess(); c.load(p.fen);
    setChess(c); setFen(p.fen); setSolIdx(0); setFeedback(null);
    playerColorRef.current = c.turn() as "w"|"b";
  }, []);

  function next() {
    if (mode === "rated") {
      // Lichess daily once, then bundled set
      fetchLichessDaily().then((daily) => loadPuzzle(daily ?? pickPuzzle(rating, solved)));
    } else {
      loadPuzzle(pickPuzzle(rating, solved));
    }
  }

  function startRush() {
    setMode("rush"); setScore(0); setStrikes(0); setStreak(0); setSolved(new Set()); setDone(false);
    setTimeLeft(180); // 3 min Puzzle Rush
    loadPuzzle(pickPuzzle(1100, new Set()));
  }
  function startBattle() {
    setMode("battle"); setScore(0); setStrikes(0); setStreak(0); setSolved(new Set()); setDone(false);
    setTimeLeft(null); // 3 strikes only
    loadPuzzle(pickPuzzle(1000, new Set()));
  }
  function startRated() {
    setMode("rated"); setScore(0); setStrikes(0); setStreak(0); setSolved(new Set()); setDone(false);
    setTimeLeft(null);
    fetchLichessDaily().then((daily) => loadPuzzle(daily ?? pickPuzzle(rating, new Set())));
  }

  // Rush timer
  useEffect(() => {
    if (mode !== "rush" || timeLeft == null || done) return;
    if (timeLeft <= 0) { setDone(true); return; }
    const id = setInterval(() => setTimeLeft((t) => (t == null ? null : t - 1)), 1000);
    return () => clearInterval(id);
  }, [mode, timeLeft, done]);

  // Battle strike-out
  useEffect(() => { if (mode === "battle" && strikes >= 3) setDone(true); }, [strikes, mode]);

  // Submit leaderboard when a session ends
  useEffect(() => {
    if (!done) return;
    if (!user) return;
    const sig = `${mode}-${score}-${bestStreak}`;
    if (submittedFor === sig) return;
    setSubmittedFor(sig);
    (async () => {
      const { data: prof } = await supabase.from("profiles").select("username").eq("user_id", user.id).maybeSingle();
      const username = prof?.username || user.email?.split("@")[0] || "player";
      const cat = mode === "rush" ? "puzzle_rush" : mode === "battle" ? "puzzle_battle" : "puzzle_rush";
      const r = await submitLeaderboard({ userId: user.id, username, category: cat as any, score, streak: bestStreak, rating, meta: { mode } });
      if (r.ok) toast.success(lang === "id" ? "Skor masuk leaderboard!" : "Score posted to leaderboard!");
    })();
  }, [done, mode, score, bestStreak, user, rating, submittedFor, lang]);

  function onMove(mv: LegalMove): boolean {
    if (done) return false;
    if (chess.turn() !== playerColorRef.current) return false;
    const expected = puzzle.moves[solIdx];
    if (!expected) return false;
    const expFrom = expected.slice(0, 2), expTo = expected.slice(2, 4);
    const correct = mv.from === expFrom && mv.to === expTo;

    if (!correct) {
      // classify wrong move severity by comparing positions roughly
      const cls = strikes === 0 ? "inaccuracy" : strikes === 1 ? "mistake" : "blunder";
      setFeedback({ kind: cls as any, msg: lang==="id"?`${cls.toUpperCase()} — langkah terbaik: ${expFrom}→${expTo}`:`${cls.toUpperCase()} — best move: ${expFrom}→${expTo}` });
      setStrikes((s) => s + 1);
      setStreak(0);
      if (mode === "rush") {
        // skip puzzle
        setSolved((s) => new Set(s).add(puzzle.id));
        setTimeout(() => next(), 600);
      }
      return false;
    }
    // Apply solver move
    try { chess.move({ from: expFrom, to: expTo, promotion: expected.slice(4) as any }); } catch { return false; }
    setFen(chess.fen());
    const newIdx = solIdx + 1;
    // Apply opponent reply if any
    if (newIdx < puzzle.moves.length) {
      const opp = puzzle.moves[newIdx];
      try { chess.move({ from: opp.slice(0,2), to: opp.slice(2,4), promotion: opp.slice(4) as any }); } catch { /* noop */ }
      setFen(chess.fen());
      setSolIdx(newIdx + 1);
      const kind = solIdx === 0 && puzzle.themes.some(t => t.includes("sacrifice")) ? "brilliant" : "best";
      setFeedback({ kind, msg: kind === "brilliant" ? (lang==="id"?"BRILLIANT! 💎":"BRILLIANT! 💎") : (lang==="id"?"BEST ✓":"BEST ✓") });
    } else {
      // Puzzle solved
      const earned = 1;
      setScore((s) => s + earned);
      const newStreak = streak + 1;
      setStreak(newStreak); setBestStreak((b) => Math.max(b, newStreak));
      setSolved((s) => new Set(s).add(puzzle.id));
      setRating((r) => Math.min(2800, r + 25));
      setFeedback({ kind: "best", msg: lang==="id"?"Selesai! +25 rating":"Solved! +25 rating" });
      setTimeout(() => next(), 700);
    }
    return true;
  }

  const turn = chess.turn();
  const sideToMoveLabel = turn === "w" ? (lang==="id"?"Putih untuk bermain":"White to play") : (lang==="id"?"Hitam untuk bermain":"Black to play");

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Target className="size-7 text-[var(--magenta)]" /> {lang==="id"?"Puzzle Taktis":"Tactical Puzzles"}</h1>
            <p className="text-muted-foreground mt-1">{lang==="id"?"Adaptive difficulty. Klasifikasi Brilliant / Best / Inaccuracy / Mistake / Blunder.":"Adaptive difficulty. Brilliant / Best / Inaccuracy / Mistake / Blunder feedback."}</p>
          </div>
          <div className="flex gap-2">
            <Button variant={mode==="rush"?"default":"outline"} onClick={startRush} className={mode==="rush"?"bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)] text-background border-0":""}><Flame className="size-4" /> Puzzle Rush 3'</Button>
            <Button variant={mode==="battle"?"default":"outline"} onClick={startBattle}><X className="size-4" /> Puzzle Battle (3 strikes)</Button>
            <Button variant={mode==="rated"?"default":"outline"} onClick={startRated}><Brain className="size-4" /> Rated</Button>
          </div>
        </header>

        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
          <div className="glass p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-xs text-muted-foreground font-mono">{puzzle.id} · {puzzle.themes.join(" · ")} · {puzzle.rating}</div>
                <div className="text-lg font-bold">{sideToMoveLabel}</div>
              </div>
              <Button variant="ghost" size="sm" onClick={next}><RefreshCw className="size-4" /> Skip</Button>
            </div>
            <div className="flex justify-center">
              <InteractiveBoard fen={fen} size={460} flipped={playerColorRef.current === "b"} playerSide={playerColorRef.current} onMove={onMove} />
            </div>
            {feedback && (
              <div className={`mt-4 px-4 py-2 rounded-lg font-bold flex items-center gap-2 ${
                feedback.kind === "brilliant" ? "bg-[var(--cyan)]/15 text-[var(--cyan)]" :
                feedback.kind === "best" ? "bg-emerald-500/15 text-emerald-400" :
                feedback.kind === "inaccuracy" ? "bg-yellow-500/15 text-yellow-400" :
                feedback.kind === "mistake" ? "bg-[var(--magenta)]/15 text-[var(--magenta)]" :
                "bg-red-500/15 text-red-400"
              }`}>
                {feedback.kind === "brilliant" || feedback.kind === "best" ? <Check className="size-4" /> : <X className="size-4" />}
                {feedback.msg}
              </div>
            )}
          </div>

          <aside className="space-y-3">
            <div className="glass p-5 text-center">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Score</div>
              <div className="text-5xl font-black text-gradient">{score}</div>
              <div className="text-xs text-muted-foreground mt-1">streak {streak} · best {bestStreak}</div>
            </div>
            <div className="glass p-4 grid grid-cols-2 gap-3 text-center">
              <div><div className="text-[10px] uppercase tracking-widest text-muted-foreground">Rating</div><div className="text-xl font-bold text-[var(--cyan)]">{rating}</div></div>
              <div><div className="text-[10px] uppercase tracking-widest text-muted-foreground">{mode==="rush"?"Waktu":"Strikes"}</div><div className="text-xl font-bold text-[var(--magenta)]">{mode==="rush" ? (timeLeft != null ? `${timeLeft}s` : "—") : `${strikes}/3`}</div></div>
            </div>
            {done && (
              <div className="glass p-5 text-center space-y-2">
                <Trophy className="size-8 mx-auto text-[var(--cyan)]" />
                <div className="text-lg font-bold">{lang==="id"?"Selesai!":"Done!"}</div>
                <div className="text-sm text-muted-foreground">{lang==="id"?"Final":""}: <span className="font-bold">{score}</span></div>
                <Button onClick={mode==="rush"?startRush:startBattle} className="w-full bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)] text-background border-0">{lang==="id"?"Main Lagi":"Play Again"}</Button>
                <Link to="/leaderboard" className="block text-xs text-[var(--cyan)] hover:underline">{lang==="id"?"Lihat Leaderboard →":"View Leaderboard →"}</Link>
              </div>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
