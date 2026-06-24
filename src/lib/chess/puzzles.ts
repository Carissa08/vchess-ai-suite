/** Small bundled tactical puzzle set for Puzzle Rush prototype.
 * Each puzzle: a position where the side-to-move must find the best line.
 * Solution is a sequence of UCI moves; opponent replies are interleaved (odd indices = solver, even = opponent).
 * Themes follow Lichess naming.
 */
export type Puzzle = {
  id: string;
  fen: string;
  moves: string[];      // UCI sequence: [solver, opp, solver, opp, ...]
  rating: number;
  themes: string[];
};

export const PUZZLE_SET: Puzzle[] = [
  { id: "p1", fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4", moves: ["f3g5"], rating: 900, themes: ["fork","opening"] },
  { id: "p2", fen: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3", moves: ["f3f7"], rating: 750, themes: ["mateIn1","scholarsMate"] },
  { id: "p3", fen: "r4rk1/ppp2ppp/2n1bn2/3pp3/3PP3/2N1BN2/PPP2PPP/2KR3R w - - 0 9", moves: ["d4e5","c6e5","f3e5"], rating: 1100, themes: ["exchange","pin"] },
  { id: "p4", fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", moves: ["d1d8"], rating: 600, themes: ["backRank","mateIn1"] },
  { id: "p5", fen: "r1bq1rk1/pp2bppp/2n2n2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 9", moves: ["d3h7","g8h7","f3g5"], rating: 1500, themes: ["sacrifice","attack","greekGift"] },
  { id: "p6", fen: "r2qkb1r/ppp2ppp/2n1bn2/3pp3/4P3/2NP1N2/PPP1BPPP/R1BQK2R w KQkq - 0 6", moves: ["e4d5","f6d5","c3d5"], rating: 1200, themes: ["exchange"] },
  { id: "p7", fen: "5rk1/pp3ppp/4p3/3p4/3P4/1QP1P3/qP3PPP/3R2K1 b - - 0 1", moves: ["a2b3","d1d3"], rating: 1300, themes: ["xrayAttack","endgame"] },
  { id: "p8", fen: "r4rk1/1bqnbppp/p2ppn2/1p6/3NPP2/2N1B3/PPPQB1PP/2KR3R w - - 0 12", moves: ["e4e5","d6e5","d4f5","e7f8","f5g7"], rating: 1800, themes: ["sacrifice","attack","kingside"] },
  { id: "p9", fen: "6k1/5p1p/6p1/8/r3R3/8/5PPP/6K1 w - - 0 1", moves: ["e4a4"], rating: 800, themes: ["endgame","rook"] },
  { id: "p10", fen: "r1bqr1k1/pp3ppp/2nbpn2/2pp4/3P1B2/2PBPN2/PP1N1PPP/R2Q1RK1 w - - 0 10", moves: ["d4c5","d6c5","d3h7","g8h7","d2e4"], rating: 1900, themes: ["greekGift","sacrifice"] },
  { id: "p11", fen: "r1bqkbnr/ppp2ppp/2n5/1B1pp3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4", moves: ["b5c6","b7c6","f3e5"], rating: 1000, themes: ["fork","opening"] },
  { id: "p12", fen: "8/8/8/8/3k4/3P4/3K4/8 w - - 0 1", moves: ["d2c2"], rating: 1100, themes: ["opposition","endgame","king"] },
  { id: "p13", fen: "r3k2r/pp1n1ppp/2pbpn2/3p4/3P1B2/2NBPN2/PPPQ1PPP/R3K2R w KQkq - 0 9", moves: ["d3h7"], rating: 1400, themes: ["sacrifice","attack"] },
  { id: "p14", fen: "5rk1/pp3ppp/3p4/2p1q3/4Q3/2P5/PP3PPP/4R1K1 w - - 0 1", moves: ["e4e5"], rating: 1250, themes: ["exchange","middlegame"] },
  { id: "p15", fen: "rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 4", moves: ["c4d5","e6d5","c3d5"], rating: 1050, themes: ["opening"] },
  { id: "p16", fen: "r1bq1rk1/pp3ppp/2n1pn2/2bp4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 9", moves: ["d4c5","f6e4"], rating: 1450, themes: ["zwischenzug","middlegame"] },
  { id: "p17", fen: "6k1/p4ppp/1p6/2pP4/2P5/1P3PP1/P6P/6K1 w - - 0 1", moves: ["d5d6"], rating: 1300, themes: ["passedPawn","endgame"] },
  { id: "p18", fen: "r1bqk2r/pp2bppp/2n1pn2/2pp4/3P4/2NBPN2/PPPB1PPP/R2QK2R w KQkq - 0 7", moves: ["d4c5","b7b6","c5b6"], rating: 1350, themes: ["pawn","opening"] },
  { id: "p19", fen: "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3", moves: ["e1f1","h4h2"], rating: 700, themes: ["mateIn2","trap"] },
  { id: "p20", fen: "2r2rk1/1p3ppp/p3p3/3pP3/3P1Q2/P4P2/1q4PP/3R1RK1 b - - 0 1", moves: ["b2d4","f4d4"], rating: 1600, themes: ["exchange","queen"] },
];

/** Try to fetch the daily Lichess puzzle (best effort, may fail offline). */
export async function fetchLichessDaily(): Promise<Puzzle | null> {
  try {
    const r = await fetch("https://lichess.org/api/puzzle/daily");
    if (!r.ok) return null;
    const j = await r.json();
    const pgn = j.game?.pgn as string | undefined;
    if (!pgn || !j.puzzle) return null;
    // Reconstruct FEN by replaying PGN up to initialPly
    const { Chess } = await import("chess.js");
    const c = new Chess();
    const moves = pgn.split(/\s+/).filter(Boolean);
    const initialPly = j.puzzle.initialPly as number;
    for (let i = 0; i <= initialPly && i < moves.length; i++) {
      try { c.move(moves[i]); } catch { /* skip */ }
    }
    return {
      id: `lichess-${j.puzzle.id}`,
      fen: c.fen(),
      moves: j.puzzle.solution as string[],
      rating: j.puzzle.rating as number,
      themes: j.puzzle.themes as string[],
    };
  } catch { return null; }
}

/** Pick next puzzle adaptively from set, biased toward target rating. */
export function pickPuzzle(targetRating: number, exclude: Set<string>): Puzzle {
  const pool = PUZZLE_SET.filter(p => !exclude.has(p.id));
  if (pool.length === 0) return PUZZLE_SET[Math.floor(Math.random() * PUZZLE_SET.length)];
  pool.sort((a, b) => Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating));
  const top = pool.slice(0, Math.min(5, pool.length));
  return top[Math.floor(Math.random() * top.length)];
}
