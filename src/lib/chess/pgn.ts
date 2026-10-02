import { Chess } from "chess.js";

export type MoveClass =
  | "brilliant" | "great" | "best" | "excellent" | "good" | "book" | "inaccuracy" | "mistake" | "blunder";

export type AnalyzedMove = {
  ply: number;
  san: string;
  fen: string;
  color: "w" | "b";
  evalCp: number;
  evalDelta: number;
  classification: MoveClass;
  capture: boolean;
  check: boolean;
  comment?: string;
  /** Set once the engine review has classified this move. */
  reviewed?: boolean;
  evalBefore?: number;
  cpl?: number;
  winLoss?: number;
  accuracy?: number;
  bestSan?: string;
  isBest?: boolean;
  explanation?: string;
};

export type ParseResult = {
  ok: boolean;
  headers: Record<string, string>;
  moves: AnalyzedMove[];
  finalFen: string;
  result: string;
  /** Non-fatal warnings: invalid tokens skipped, recovered moves count, etc. */
  warnings: string[];
  /** Fatal error message, if any. Never thrown. */
  error?: string;
};

const PIECE_VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

function evaluatePosition(chess: Chess): number {
  let score = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      const val = PIECE_VAL[sq.type] ?? 0;
      score += sq.color === "w" ? val : -val;
    }
  }
  const turn = chess.turn();
  const myMoves = chess.moves().length;
  score += (turn === "w" ? myMoves : -myMoves) * 2;
  if (chess.isCheckmate()) score += turn === "w" ? -100000 : 100000;
  return score;
}

function classify(deltaForMover: number, isCapture: boolean, isCheck: boolean): MoveClass {
  const d = deltaForMover;
  if (d <= -300) return "blunder";
  if (d <= -150) return "mistake";
  if (d <= -50) return "inaccuracy";
  if (d >= 200 && (isCapture || isCheck)) return "brilliant";
  if (d >= 100) return "great";
  if (d >= 0) return "best";
  return "book";
}

/** Loose FEN sanity check (6 fields, board has 8 ranks of correct length). */
export function validateFen(fen: string): { ok: boolean; reason?: string } {
  if (!fen || typeof fen !== "string") return { ok: false, reason: "FEN kosong" };
  const f = fen.trim();
  const parts = f.split(/\s+/);
  if (parts.length < 4) return { ok: false, reason: "FEN harus minimal 4 bagian (board, turn, castling, ep)" };
  const ranks = parts[0].split("/");
  if (ranks.length !== 8) return { ok: false, reason: "Papan harus 8 baris dipisah '/'" };
  for (const r of ranks) {
    let count = 0;
    for (const ch of r) {
      if (/[1-8]/.test(ch)) count += parseInt(ch, 10);
      else if (/[prnbqkPRNBQK]/.test(ch)) count += 1;
      else return { ok: false, reason: `Karakter tidak valid di papan: '${ch}'` };
    }
    if (count !== 8) return { ok: false, reason: `Baris '${r}' tidak berjumlah 8 kotak` };
  }
  if (!/^[wb]$/.test(parts[1])) return { ok: false, reason: "Giliran harus 'w' atau 'b'" };
  // Final check: chess.js accepts it
  try {
    const c = new Chess();
    c.load(f);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, reason: e?.message || "FEN tidak diterima engine" };
  }
}

/** Bulletproof PGN parser. NEVER throws. Returns a ParseResult even on failure. */
export function safeParseAndAnalyze(pgn: string): ParseResult {
  const warnings: string[] = [];
  if (!pgn || !pgn.trim()) {
    return emptyResult("PGN kosong / empty PGN");
  }

  // Attempt 1: strict-ish load via chess.js
  const chess = new Chess();
  let loaded = false;
  try {
    chess.loadPgn(pgn, { strict: false });
    loaded = true;
  } catch (e: any) {
    warnings.push(`Strict load failed: ${e?.message || "unknown"} — attempting recovery`);
  }

  if (!loaded) {
    // Attempt 2: token-by-token recovery
    try {
      const recovered = tokenRecovery(pgn, warnings);
      return buildResult(recovered, warnings);
    } catch (e: any) {
      return emptyResult(e?.message || "PGN tidak dapat dibaca", warnings);
    }
  }

  try {
    return buildResult(chess, warnings);
  } catch (e: any) {
    return emptyResult(e?.message || "Gagal membangun analisis", warnings);
  }
}

function tokenRecovery(pgn: string, warnings: string[]): Chess {
  const c = new Chess();
  // Headers
  for (const line of pgn.split("\n")) {
    const m = line.match(/^\[(\w+)\s+"([^"]*)"\]/);
    if (m) {
      try { c.header(m[1], m[2]); } catch { /* ignore bad headers */ }
    }
  }
  // Body
  const body = pgn
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\$\d+/g, " ")
    .replace(/\d+\.(\.\.)?/g, " ")
    .replace(/(1-0|0-1|1\/2-1\/2|\*)/g, " ");
  const tokens = body.split(/\s+/).filter(Boolean);
  let applied = 0;
  for (const tok of tokens) {
    try {
      c.move(tok);
      applied++;
    } catch {
      warnings.push(`Skipped invalid token "${tok}" at ply ${applied + 1}`);
      // continue, don't break — try next token
    }
  }
  warnings.push(`Recovered ${applied} of ${tokens.length} tokens`);
  return c;
}

function emptyResult(error: string, warnings: string[] = []): ParseResult {
  return {
    ok: false,
    headers: {},
    moves: [],
    finalFen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    result: "*",
    warnings,
    error,
  };
}

function buildResult(chess: Chess, warnings: string[] = []): ParseResult {
  const rawHeaders = chess.header() as Record<string, string | null | undefined>;
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) if (v != null) headers[k] = String(v);
  const history = chess.history({ verbose: true });

  const replay = new Chess();
  const moves: AnalyzedMove[] = [];
  let prevEval = evaluatePosition(replay);

  history.forEach((m, idx) => {
    try {
      replay.move(m.san);
    } catch {
      warnings.push(`Replay failed at move ${idx + 1} (${m.san})`);
      return;
    }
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
    ok: moves.length > 0,
    headers,
    moves,
    finalFen: replay.fen(),
    result: headers.Result || (chess.isCheckmate() ? (chess.turn() === "w" ? "0-1" : "1-0") : "*"),
    warnings,
  };
}

/** Back-compat shim. */
export function parseAndAnalyze(pgn: string) {
  const r = safeParseAndAnalyze(pgn);
  return { headers: r.headers, moves: r.moves, finalFen: r.finalFen, result: r.result };
}

export const SAMPLE_PGN = `[Event "Immortal Game"]
[Site "London"]
[Date "1851.06.21"]
[White "Anderssen"]
[Black "Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`;
