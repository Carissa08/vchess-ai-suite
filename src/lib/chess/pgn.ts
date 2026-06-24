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
  // chess.js v1 loadPgn throws on invalid
  chess.loadPgn(pgn, { strict: false });
  const rawHeaders = chess.header() as Record<string, string | null | undefined>;
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) if (v != null) headers[k] = String(v);
  const history = chess.history({ verbose: true });

  // Replay to capture per-move FEN + eval
  const replay = new Chess();
  const moves: AnalyzedMove[] = [];
  let prevEval = evaluatePosition(replay);

  history.forEach((m, idx) => {
    replay.move(m.san);
    const evalCp = evaluatePosition(replay);
    const color = m.color;
    // delta from POV of mover: positive = improved their side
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

export const SAMPLE_PGN = `[Event "Sample"]
[White "Magnus"]
[Black "Hikaru"]
[Result "1-0"]

1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7 11. g4 b5 12. g5 b4 13. Ne2 Ne8 14. f4 a5 15. f5 a4 16. Nbd4 exd4 17. Nxd4 b3 18. Kb1 bxc2+ 19. Nxc2 Bb3 20. axb3 axb3 21. Na3 Ne5 22. h4 Ra5 23. Qf2 Qa8 24. Bh3 Qa6 25. Bg2 Nf6 26. gxf6 Bxf6 27. f6 Ra7 28. fxg7 1-0`;
