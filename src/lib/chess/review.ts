/**
 * Engine-based Game Review (client-only).
 * For every move: evaluate the position BEFORE (best move + eval) and AFTER,
 * normalise both to the mover's point of view, convert to win-probability and
 * classify by the win% the move gave away. Positions are analysed one at a
 * time through the shared Stockfish worker, so the UI never freezes.
 */
import { Chess } from "chess.js";
import { getEngine } from "./stockfish";
import { detectOpening } from "./openings";
import type { AnalyzedMove, MoveClass } from "./pgn";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

type PosEval = { whiteCp: number; mateWhite?: number; bestUci?: string; pv: string[] };

/** Win probability (0-100) for a centipawn score, same curve family Lichess uses. */
export function winPct(cp: number) {
  const c = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}
/** Per-move accuracy from win% lost. */
export function moveAccuracy(loss: number) {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
}

function material(c: Chess, color: "w" | "b") {
  let s = 0;
  for (const row of c.board()) for (const sq of row) if (sq && sq.color === color) s += VAL[sq.type];
  return s;
}

function uciToSan(fen: string, uci?: string) {
  if (!uci) return undefined;
  try {
    const c = new Chess(fen);
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: (uci[4] as any) || undefined }).san;
  } catch { return undefined; }
}

/** Play a PV from fen; returns material balance change for `color` after n plies. */
function pvMaterialSwing(fen: string, pv: string[], color: "w" | "b", plies = 4) {
  try {
    const c = new Chess(fen);
    const opp = color === "w" ? "b" : "w";
    const before = material(c, color) - material(c, opp);
    for (const u of pv.slice(0, plies)) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: (u[4] as any) || undefined });
    return material(c, color) - material(c, opp) - before;
  } catch { return 0; }
}

async function evalPosition(fen: string, movetime: number): Promise<PosEval> {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { whiteCp: c.turn() === "w" ? -100000 : 100000, mateWhite: 0, pv: [] };
  if (c.isDraw() || c.isStalemate()) return { whiteCp: 0, pv: [] };
  const sf = await getEngine();
  const info = await sf.evaluate(fen, { movetime });
  const stm = fen.split(" ")[1] === "b" ? -1 : 1;
  return {
    whiteCp: info.scoreWhiteCp,
    mateWhite: info.mate != null ? info.mate * stm : undefined,
    bestUci: info.bestMove ?? info.pv[0],
    pv: info.pv,
  };
}

export type ReviewSummary = {
  accuracy: { w: number; b: number };
  counts: { w: Record<string, number>; b: Record<string, number> };
  keyMoments: number[]; // indexes into moves, biggest swings first
};

export async function reviewMoves(
  moves: AnalyzedMove[],
  opts: { startFen?: string; movetime?: number; lang?: "id" | "en"; onProgress?: (done: number, total: number, moves: AnalyzedMove[]) => void } = {},
): Promise<{ moves: AnalyzedMove[]; summary: ReviewSummary }> {
  const id = opts.lang !== "en";
  const movetime = opts.movetime ?? 600;
  const startFen = opts.startFen || START_FEN;
  const fens = [startFen, ...moves.map((m) => m.fen)];
  const evals: PosEval[] = [];
  const out = moves.map((m) => ({ ...m }));
  const history = moves.map((m) => m.san);
  const opening = startFen === START_FEN ? detectOpening(history) : null;
  const bookPly = opening ? opening.ply : 0;

  evals.push(await evalPosition(fens[0], movetime));
  for (let i = 0; i < out.length; i++) {
    evals.push(await evalPosition(fens[i + 1], movetime));
    const m = out[i];
    const pre = evals[i];
    const post = evals[i + 1];
    const sign = m.color === "w" ? 1 : -1;
    const beforeCp = pre.whiteCp * sign;
    const afterCp = post.whiteCp * sign;
    const wpBefore = winPct(beforeCp);
    const wpAfter = winPct(afterCp);
    const loss = Math.max(0, wpBefore - wpAfter);
    const cpl = Math.max(0, Math.min(1000, beforeCp) - Math.min(1000, afterCp));
    const playedUci = (() => {
      try { const c = new Chess(fens[i]); const r = c.move(m.san); return r.from + r.to + (r.promotion ?? ""); } catch { return ""; }
    })();
    const isBest = !!pre.bestUci && playedUci === pre.bestUci;
    const bestSan = uciToSan(fens[i], pre.bestUci);

    // Sacrifice: mover is down material along the engine's best line after this move
    const moverColor = m.color;
    const swing = pvMaterialSwing(fens[i + 1], post.pv, moverColor, 4);
    const prev = i > 0 ? out[i - 1] : undefined;

    let cls: MoveClass;
    if (i < bookPly) cls = "book";
    else if ((isBest || loss < 1) && swing <= -2 && wpAfter >= 50 && wpBefore < 97) cls = "brilliant";
    else if ((isBest || loss < 1) && prev && (prev.classification === "mistake" || prev.classification === "blunder") && wpAfter - (100 - winPct(evals[i - 1].whiteCp * -sign)) > 10) cls = "great";
    else if (isBest || loss < 1) cls = "best";
    else if (loss < 2.5) cls = "excellent";
    else if (loss < 5) cls = "good";
    else if (loss < 10) cls = "inaccuracy";
    else if (loss < 20) cls = "mistake";
    else cls = "blunder";

    // Data-driven explanation
    let why = "";
    const oppReply = uciToSan(fens[i + 1], post.bestUci);
    if (cls === "blunder" || cls === "mistake" || cls === "inaccuracy") {
      if (post.mateWhite != null && Math.sign(post.mateWhite) === -sign) {
        why = id ? `Langkah ini memberi lawan skakmat dalam ${Math.abs(post.mateWhite)} langkah${oppReply ? ` dimulai ${oppReply}` : ""}.` : `This allows mate in ${Math.abs(post.mateWhite)}${oppReply ? ` starting with ${oppReply}` : ""}.`;
      } else if (swing <= -2) {
        why = id ? `Lawan bisa menjawab ${oppReply ?? "dengan kuat"} dan memenangkan sekitar ${Math.abs(swing)} poin materi.` : `Opponent can reply ${oppReply ?? "strongly"} and win about ${Math.abs(swing)} points of material.`;
      } else if (pre.mateWhite != null && Math.sign(pre.mateWhite) === sign) {
        why = id ? `Ada skakmat dalam ${Math.abs(pre.mateWhite)} yang terlewat.` : `Missed a forced mate in ${Math.abs(pre.mateWhite)}.`;
      } else {
        why = id ? `Posisi memburuk (peluang menang turun ${loss.toFixed(0)}%). ${oppReply ? `Lawan kini punya ${oppReply}.` : ""}` : `Position worsens (win chance drops ${loss.toFixed(0)}%). ${oppReply ? `Opponent now has ${oppReply}.` : ""}`;
      }
    } else if (cls === "brilliant") {
      why = id ? `Pengorbanan sekitar ${Math.abs(swing)} poin materi yang tetap merupakan pilihan terbaik mesin.` : `Sacrifices about ${Math.abs(swing)} points of material and is still the engine's top choice.`;
    } else if (cls === "great") {
      why = id ? "Langkah tepat yang menghukum kesalahan lawan." : "The precise move that punishes the opponent's error.";
    }

    out[i] = {
      ...m,
      evalCp: post.whiteCp,
      evalDelta: afterCp - beforeCp,
      classification: cls,
      reviewed: true,
      evalBefore: pre.whiteCp,
      cpl: Math.round(cpl),
      winLoss: Math.round(loss * 10) / 10,
      accuracy: Math.round(moveAccuracy(loss)),
      bestSan: isBest ? m.san : bestSan,
      isBest,
      explanation: why || undefined,
    };
    opts.onProgress?.(i + 1, out.length, out);
  }

  const acc = (c: "w" | "b") => {
    const xs = out.filter((m) => m.color === c && m.classification !== "book").map((m) => m.accuracy ?? 100);
    return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 100;
  };
  const counts = { w: {} as Record<string, number>, b: {} as Record<string, number> };
  for (const m of out) counts[m.color][m.classification] = (counts[m.color][m.classification] || 0) + 1;
  const keyMoments = out
    .map((m, i) => ({ i, l: m.winLoss ?? 0, c: m.classification }))
    .filter((x) => x.c === "blunder" || x.c === "mistake" || x.c === "brilliant" || x.c === "great")
    .sort((a, b) => (b.c === "brilliant" ? 100 : b.l) - (a.c === "brilliant" ? 100 : a.l))
    .slice(0, 5)
    .map((x) => x.i);

  return { moves: out, summary: { accuracy: { w: acc("w"), b: acc("b") }, counts, keyMoments } };
}
