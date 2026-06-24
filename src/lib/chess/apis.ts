/** Public APIs — Chess.com (https://api.chess.com) and Lichess (https://lichess.org/api). No keys needed. */

export type TimeClass = "bullet" | "blitz" | "rapid" | "classical" | "daily";

export type PlatformStats = {
  platform: "chesscom" | "lichess";
  username: string;
  avatar?: string;
  country?: string;
  ratings: Partial<Record<TimeClass, number>>;
  totalGames: number;
  wins: number;
  losses: number;
  draws: number;
};

export async function fetchChessComStats(username: string): Promise<PlatformStats> {
  const u = username.trim().toLowerCase();
  const [profileR, statsR] = await Promise.all([
    fetch(`https://api.chess.com/pub/player/${u}`),
    fetch(`https://api.chess.com/pub/player/${u}/stats`),
  ]);
  if (!profileR.ok) throw new Error("Chess.com user not found");
  const profile = await profileR.json();
  const stats = statsR.ok ? await statsR.json() : {};
  const map: Record<string, TimeClass> = {
    chess_bullet: "bullet",
    chess_blitz: "blitz",
    chess_rapid: "rapid",
    chess_daily: "daily",
  };
  const ratings: Partial<Record<TimeClass, number>> = {};
  let wins = 0, losses = 0, draws = 0;
  for (const [k, tc] of Object.entries(map)) {
    const node = stats[k];
    if (node?.last?.rating) ratings[tc] = node.last.rating;
    if (node?.record) {
      wins += node.record.win || 0;
      losses += node.record.loss || 0;
      draws += node.record.draw || 0;
    }
  }
  return {
    platform: "chesscom",
    username: profile.username || u,
    avatar: profile.avatar,
    country: profile.country?.split("/").pop(),
    ratings,
    totalGames: wins + losses + draws,
    wins, losses, draws,
  };
}

export async function fetchLichessStats(username: string): Promise<PlatformStats> {
  const u = username.trim();
  const r = await fetch(`https://lichess.org/api/user/${u}`);
  if (!r.ok) throw new Error("Lichess user not found");
  const data = await r.json();
  const perfs = data.perfs || {};
  const ratings: Partial<Record<TimeClass, number>> = {};
  (["bullet", "blitz", "rapid", "classical"] as TimeClass[]).forEach((tc) => {
    if (perfs[tc]?.rating) ratings[tc] = perfs[tc].rating;
  });
  const c = data.count || {};
  return {
    platform: "lichess",
    username: data.username || u,
    avatar: undefined,
    country: data.profile?.country,
    ratings,
    totalGames: c.all || 0,
    wins: c.win || 0,
    losses: c.loss || 0,
    draws: c.draw || 0,
  };
}

export type RecentGame = {
  white: string;
  black: string;
  result: string;
  pgn?: string;
  url?: string;
  timeClass?: TimeClass;
  endTime?: number;
  opening?: string;
};

export async function fetchChessComRecent(username: string, monthsBack = 1): Promise<RecentGame[]> {
  const u = username.trim().toLowerCase();
  const now = new Date();
  const out: RecentGame[] = [];
  for (let i = 0; i < monthsBack; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const r = await fetch(`https://api.chess.com/pub/player/${u}/games/${yy}/${mm}`);
    if (!r.ok) continue;
    const j = await r.json();
    for (const g of j.games || []) {
      out.push({
        white: g.white?.username,
        black: g.black?.username,
        result: g.white?.result === "win" ? "1-0" : g.black?.result === "win" ? "0-1" : "1/2-1/2",
        pgn: g.pgn,
        url: g.url,
        timeClass: g.time_class as TimeClass,
        endTime: g.end_time,
        opening: g.eco,
      });
    }
  }
  return out.sort((a, b) => (b.endTime ?? 0) - (a.endTime ?? 0)).slice(0, 50);
}

export async function fetchLichessRecent(username: string, max = 30): Promise<RecentGame[]> {
  const u = username.trim();
  const r = await fetch(`https://lichess.org/api/games/user/${u}?max=${max}&opening=true&pgnInJson=true`, {
    headers: { Accept: "application/x-ndjson" },
  });
  if (!r.ok) return [];
  const text = await r.text();
  const out: RecentGame[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const g = JSON.parse(line);
      const result = g.winner === "white" ? "1-0" : g.winner === "black" ? "0-1" : "1/2-1/2";
      out.push({
        white: g.players?.white?.user?.name || "?",
        black: g.players?.black?.user?.name || "?",
        result,
        pgn: g.pgn,
        url: `https://lichess.org/${g.id}`,
        timeClass: g.speed,
        endTime: g.lastMoveAt,
        opening: g.opening?.name,
      });
    } catch { /* skip */ }
  }
  return out;
}
