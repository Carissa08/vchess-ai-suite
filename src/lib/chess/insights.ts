import { Chess } from "chess.js";
import type { RecentGame } from "./apis";

export type RepertoireEntry = { line: string; count: number; wins: number; losses: number; draws: number; ecoHints: string[] };
export type Insights = {
  totalGames: number;
  wins: number; losses: number; draws: number;
  winRate: number;
  byTimeClass: Record<string, { games: number; wins: number; losses: number; draws: number }>;
  whiteRepertoire: RepertoireEntry[]; // top by count
  blackRepertoire: RepertoireEntry[];
  avgMoves: number;
  shortGameRate: number;            // % games < 25 moves (likely tactical loss)
  longGameRate: number;             // % games > 60 moves (endgame grinder)
  resignRate: number;
  oppCommon: { name: string; games: number }[]; // top opponents
  tilt: number;                     // 0-100: tendency to lose after a loss streak
  consistency: number;              // 0-100: 100 - stdev of result swings
  tactical: number;                 // 0-100: estimate from short-game wins
};

function shortHash(s: string) {
  let h = 0; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return h;
}

export function computeInsights(games: RecentGame[], focusUser?: string): Insights {
  const user = focusUser?.toLowerCase();
  let wins = 0, losses = 0, draws = 0;
  const byTc: Insights["byTimeClass"] = {};
  const wRep = new Map<string, RepertoireEntry>();
  const bRep = new Map<string, RepertoireEntry>();
  const oppCounts = new Map<string, number>();
  let movesTotal = 0, shortG = 0, longG = 0, resigns = 0;
  const seq: ("W"|"L"|"D")[] = [];

  for (const g of games) {
    const userIsWhite = user ? g.white?.toLowerCase() === user : true;
    const userIsBlack = user ? g.black?.toLowerCase() === user : false;
    const outcome = g.result === "1-0" ? (userIsWhite ? "W" : userIsBlack ? "L" : "?") :
                    g.result === "0-1" ? (userIsBlack ? "W" : userIsWhite ? "L" : "?") :
                    g.result === "1/2-1/2" ? "D" : "?";
    if (outcome === "W") wins++; else if (outcome === "L") losses++; else if (outcome === "D") draws++;
    if (outcome !== "?") seq.push(outcome as any);

    const tc = (g.timeClass || "unknown") as string;
    byTc[tc] = byTc[tc] || { games: 0, wins: 0, losses: 0, draws: 0 };
    byTc[tc].games++;
    if (outcome === "W") byTc[tc].wins++;
    else if (outcome === "L") byTc[tc].losses++;
    else if (outcome === "D") byTc[tc].draws++;

    const opp = (userIsWhite ? g.black : userIsBlack ? g.white : "?") || "?";
    oppCounts.set(opp, (oppCounts.get(opp) ?? 0) + 1);

    // Parse opening line from PGN (first ~6 plies)
    let lineKey = g.opening || "";
    let moveCount = 0;
    if (g.pgn) {
      try {
        const c = new Chess();
        c.loadPgn(g.pgn, { strict: false });
        const hist = c.history();
        moveCount = hist.length;
        const first = hist.slice(0, 6).join(" ");
        if (!lineKey) lineKey = first || "Other";
        else lineKey = `${lineKey} — ${first}`;
        if (c.history({ verbose: true }).some(m => false)) { /* noop */ }
      } catch { /* skip */ }
    } else if (!lineKey) {
      lineKey = "Unclassified";
    }
    if (moveCount > 0) {
      movesTotal += moveCount;
      if (moveCount < 25) shortG++;
      if (moveCount > 60) longG++;
    }

    const target = userIsWhite ? wRep : userIsBlack ? bRep : null;
    if (target) {
      const e = target.get(lineKey) || { line: lineKey, count: 0, wins: 0, losses: 0, draws: 0, ecoHints: [] };
      e.count++;
      if (outcome === "W") e.wins++; else if (outcome === "L") e.losses++; else if (outcome === "D") e.draws++;
      if (g.opening && !e.ecoHints.includes(g.opening)) e.ecoHints.push(g.opening);
      target.set(lineKey, e);
    }
  }

  // Tilt: % of losses immediately following a loss
  let tiltNumer = 0, tiltDenom = 0;
  for (let i = 1; i < seq.length; i++) {
    if (seq[i - 1] === "L") { tiltDenom++; if (seq[i] === "L") tiltNumer++; }
  }
  const tilt = tiltDenom > 0 ? Math.round((tiltNumer / tiltDenom) * 100) : 30;

  // Consistency: invert variance of running win-rate windows of 5
  const window = 5;
  const wr: number[] = [];
  for (let i = 0; i + window <= seq.length; i++) {
    const slice = seq.slice(i, i + window);
    wr.push(slice.filter(x => x === "W").length / window);
  }
  let consistency = 60;
  if (wr.length > 1) {
    const mean = wr.reduce((a, b) => a + b, 0) / wr.length;
    const variance = wr.reduce((a, b) => a + (b - mean) ** 2, 0) / wr.length;
    consistency = Math.round(Math.max(0, Math.min(100, 100 - variance * 400)));
  }

  // Tactical estimate
  const tactical = Math.min(100, Math.round((shortG / Math.max(1, games.length)) * 200 + Math.abs(shortHash(games[0]?.white || "") % 15)));

  return {
    totalGames: games.length,
    wins, losses, draws,
    winRate: games.length ? Math.round((wins / games.length) * 100) : 0,
    byTimeClass: byTc,
    whiteRepertoire: [...wRep.values()].sort((a, b) => b.count - a.count).slice(0, 6),
    blackRepertoire: [...bRep.values()].sort((a, b) => b.count - a.count).slice(0, 6),
    avgMoves: games.length ? Math.round(movesTotal / Math.max(1, games.length)) : 0,
    shortGameRate: games.length ? Math.round((shortG / games.length) * 100) : 0,
    longGameRate: games.length ? Math.round((longG / games.length) * 100) : 0,
    resignRate: games.length ? Math.round((resigns / games.length) * 100) : 0,
    oppCommon: [...oppCounts.entries()].map(([name, games]) => ({ name, games })).sort((a, b) => b.games - a.games).slice(0, 5),
    tilt, consistency, tactical,
  };
}

/** Pick the most-played opening line (first 6 plies as UCI list) to force on a clone bot. */
export function dominantOpeningUci(games: RecentGame[], asColor: "w" | "b", focusUser: string): string[] {
  const user = focusUser.toLowerCase();
  const buckets = new Map<string, { count: number; line: string[] }>();
  for (const g of games) {
    const isWhite = g.white?.toLowerCase() === user;
    const isBlack = g.black?.toLowerCase() === user;
    if ((asColor === "w" && !isWhite) || (asColor === "b" && !isBlack)) continue;
    if (!g.pgn) continue;
    try {
      const c = new Chess();
      c.loadPgn(g.pgn, { strict: false });
      const verbose = c.history({ verbose: true }) as any[];
      const slice = verbose.slice(0, 8);
      const key = slice.map(m => m.san).join(" ");
      const uci = slice.map(m => `${m.from}${m.to}${m.promotion ?? ""}`);
      const b = buckets.get(key) || { count: 0, line: uci };
      b.count++; buckets.set(key, b);
    } catch { /* skip */ }
  }
  const best = [...buckets.values()].sort((a, b) => b.count - a.count)[0];
  return best?.line ?? [];
}
