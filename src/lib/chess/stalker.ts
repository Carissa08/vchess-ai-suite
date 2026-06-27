import type { RecentGame } from "./apis";

export type StalkerInsights = {
  score: number;                 // 0-100 — overall "scoutability" score
  totalGames: number;
  winRate: number;
  drawRate: number;
  lossRate: number;
  whiteWinRate: number;
  blackWinRate: number;
  tilt: number;                  // 0-100 — how much losses cluster (consecutive losses)
  consistency: number;           // 0-100
  topOpenings: { name: string; count: number; winRate: number }[];
  weakestOpenings: { name: string; count: number; winRate: number }[];
  preferredTimeClass: string;
  recentForm: ("W"|"L"|"D")[];
};

export function computeStalker(games: RecentGame[], myUsername: string): StalkerInsights {
  const me = myUsername.toLowerCase();
  let wins = 0, losses = 0, draws = 0, whiteWins = 0, whiteGames = 0, blackWins = 0, blackGames = 0;
  const openings = new Map<string, { wins: number; losses: number; draws: number }>();
  const tc = new Map<string, number>();
  const form: ("W"|"L"|"D")[] = [];
  let streak = 0, maxLossStreak = 0;

  for (const g of games) {
    const playedWhite = (g.white || "").toLowerCase() === me;
    const playedBlack = (g.black || "").toLowerCase() === me;
    if (!playedWhite && !playedBlack) continue;
    const r = g.result;
    let outcome: "W"|"L"|"D" = "D";
    if (r === "1-0") outcome = playedWhite ? "W" : "L";
    else if (r === "0-1") outcome = playedBlack ? "W" : "L";
    else outcome = "D";

    if (outcome === "W") wins++;
    else if (outcome === "L") losses++;
    else draws++;

    if (playedWhite) { whiteGames++; if (outcome === "W") whiteWins++; }
    if (playedBlack) { blackGames++; if (outcome === "W") blackWins++; }

    form.push(outcome);
    if (outcome === "L") { streak++; maxLossStreak = Math.max(maxLossStreak, streak); }
    else streak = 0;

    // Clean opening: strip URLs (Chess.com sometimes returns ECO URL only), filter junk
    let rawOpening = (g.opening || "").trim();
    if (/^https?:\/\//i.test(rawOpening)) {
      // Try to derive a friendly name from the URL slug (e.g. .../openings/Sicilian-Defense)
      const m = rawOpening.match(/\/openings?\/([^/?#]+)/i);
      rawOpening = m ? decodeURIComponent(m[1]).replace(/[-_]+/g, " ") : "";
    }
    if (!rawOpening || rawOpening.toLowerCase() === "unknown") rawOpening = "Unclassified";
    const key = rawOpening.split(":")[0].trim().slice(0, 40);
    const cur = openings.get(key) || { wins: 0, losses: 0, draws: 0 };
    if (outcome === "W") cur.wins++; else if (outcome === "L") cur.losses++; else cur.draws++;
    openings.set(key, cur);

    if (g.timeClass) tc.set(g.timeClass, (tc.get(g.timeClass) || 0) + 1);
  }

  const total = wins + losses + draws || 1;
  const openingsArr = [...openings.entries()].map(([name, v]) => {
    const n = v.wins + v.losses + v.draws;
    return { name, count: n, winRate: n ? v.wins / n : 0 };
  });
  const topOpenings = [...openingsArr].sort((a, b) => b.count - a.count).slice(0, 5);
  const weakestOpenings = [...openingsArr].filter(o => o.count >= 2).sort((a, b) => a.winRate - b.winRate).slice(0, 5);

  const preferredTimeClass = [...tc.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "blitz";
  const tilt = Math.min(100, Math.round((maxLossStreak / Math.max(total, 1)) * 250));
  const winRate = wins / total;
  // consistency: inverse stddev of outcomes near 0/1
  const consistency = Math.max(0, Math.round(100 - Math.abs(0.5 - winRate) * 80 - tilt * 0.3));

  // Stalker Score combines: data richness + readability of pattern
  const score = Math.min(100, Math.round(
    Math.log2(total + 1) * 8 +              // more games = more readable
    (1 - Math.abs(0.5 - winRate)) * 25 +    // mid-range win rates = more pattern
    (consistency * 0.3) +
    (topOpenings.length >= 3 ? 15 : topOpenings.length * 4) +
    (tilt * 0.15)
  ));

  return {
    score,
    totalGames: total,
    winRate, drawRate: draws / total, lossRate: losses / total,
    whiteWinRate: whiteGames ? whiteWins / whiteGames : 0,
    blackWinRate: blackGames ? blackWins / blackGames : 0,
    tilt, consistency,
    topOpenings, weakestOpenings,
    preferredTimeClass,
    recentForm: form.slice(0, 12),
  };
}
