import { Chess } from "chess.js";

export type MoveClass =
  | "brilliant" | "great" | "best" | "book" | "inaccuracy" | "mistake" | "blunder";

export type AnalyzedMove = {
  ply: number;
  san: string;
  fen: string;
  color: "w" | "b";
  evalCp: number;          // centipawns from white's POV (heuristic)
  evalDelta: number;       // change vs previous position
  classification: MoveClass;
  capture: boolean;
  check: boolean;
  comment?: string;
};

const PIECE_VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

/** Lightweight heuristic evaluation (material + tempo). Real Stockfish 18 hookup planned next iteration. */
function evaluatePosition(chess: Chess): number {
  let score = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const val = PIECE_VAL[sq.type] ?? 0;
      score += sq.color === "w" ? val : -val;
    }
  }
  // mobility bonus
  const turn = chess.turn();
  const myMoves = chess.moves().length;
  // light tempo: who has the move advantage
  score += (turn === "w" ? myMoves : -myMoves) * 2;
  if (chess.isCheckmate()) score += turn === "w" ? -100000 : 100000;
  return score;
}

function classify(deltaForMover: number, isCapture: boolean, isCheck: boolean): MoveClass {
  // deltaForMover negative = position got worse for the side that moved (relative to expected best)
  const d = deltaForMover;
  if (d <= -300) return "blunder";
  if (d <= -150) return "mistake";
  if (d <= -50) return "inaccuracy";
  if (d >= 200 && (isCapture || isCheck)) return "brilliant";
  if (d >= 100) return "great";
  if (d >= 0) return "best";
  return "book";
}

export function parseAndAnalyze(pgn: string): {
  headers: Record<string, string>;
  moves: AnalyzedMove[];
  finalFen: string;
  result: string;
} {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn, { strict: false });
  } catch {
    // Fallback: try move-by-move, stop at first invalid move
    const cleaned = pgn
      .replace(/\{[^}]*\}/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\$\d+/g, "")
      .replace(/\d+\.(\.\.)?/g, "")
      .replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, "")
      .trim();
    const headerLines: string[] = [];
    const bodyLines: string[] = [];
    for (const line of pgn.split("\n")) {
      if (line.trim().startsWith("[")) headerLines.push(line);
      else bodyLines.push(line);
    }
    const fresh = new Chess();
    for (const h of headerLines) {
      const m = h.match(/\[(\w+)\s+"([^"]*)"\]/);
      if (m) fresh.header(m[1], m[2]);
    }
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    for (const tok of tokens) {
      try { fresh.move(tok); } catch { break; }
    }
    Object.assign(chess, fresh);
    // Use fresh as our source
    return buildResult(fresh);
  }
  return buildResult(chess);
}

function buildResult(chess: Chess) {
  const rawHeaders = chess.header() as Record<string, string | null | undefined>;
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) if (v != null) headers[k] = String(v);
  const history = chess.history({ verbose: true });

  const replay = new Chess();
  const moves: AnalyzedMove[] = [];
  let prevEval = evaluatePosition(replay);

  history.forEach((m, idx) => {
    replay.move(m.san);
    const evalCp = evaluatePosition(replay);
    const color = m.color;
    const deltaWhitePov = evalCp - prevEval;
    const deltaForMover = color === "w" ? deltaWhitePov : -deltaWhitePov;
    const capture = m.flags.includes("c") || m.flags.includes("e");
    const check = replay.inCheck();
    moves.push({
      ply: idx + 1,
      san: m.san,
      fen: replay.fen(),
      color,
      evalCp,
      evalDelta: deltaForMover,
      classification: classify(deltaForMover, capture, check),
      capture,
      check,
    });
    prevEval = evalCp;
  });

  return {
    headers,
    moves,
    finalFen: replay.fen(),
    result: headers.Result || (chess.isCheckmate() ? (chess.turn() === "w" ? "0-1" : "1-0") : "*"),
  };
}

export const SAMPLE_PGN = `[Event "Immortal Game"]
[Site "London"]
[Date "1851.06.21"]
[White "Anderssen"]
[Black "Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`;
