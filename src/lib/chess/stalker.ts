import type { RecentGame } from "./apis";

export type PlayerCard = {
  ovr: number;       // 35-99
  attack: number;    // 0-99
  defense: number;
  time: number;
  mental: number;
  archetype: string;
};

export type HunterMode = {
  stability: number;     // 0-100
  tilt: number;          // 0-100 — higher = more tilt
  postLoss: number;      // 0-100 — win% after a loss
  timeouts: number;      // 0-100 — % games lost on time
  lossStreak: number;    // raw count
  resigns: number;       // 0-100 — % resigned before mate
  howToBeat: string[];
};

export type OverallAssessment = {
  summary: string;
  strengths: { title: string; body: string }[];
  improve: { title: string; body: string }[];
  training: { title: string; body: string }[];
};

export type Predictability = {
  score: number;             // 0-100
  band: "Unpredictable" | "Moderate" | "Predictable" | "Very Easy";
  factors: { icon: string; label: string; body: string; active: boolean }[];
};

export type StalkerInsights = {
  score: number;
  predictability: Predictability;
  totalGames: number;
  winRate: number;
  drawRate: number;
  lossRate: number;
  whiteWinRate: number;
  blackWinRate: number;
  tilt: number;
  consistency: number;
  topOpenings: { name: string; count: number; winRate: number }[];
  weakestOpenings: { name: string; count: number; winRate: number }[];
  trapsUsed: { name: string; count: number; winRate: number }[];
  fallsInto: { name: string; count: number; winRate: number }[];
  preferredTimeClass: string;
  recentForm: ("W"|"L"|"D")[];
  playerCard: PlayerCard;
  hunter: HunterMode;
  assessment: OverallAssessment;
};

function cleanOpeningName(raw: string) {
  let s = (raw || "").trim();
  if (/^https?:\/\//i.test(s)) {
    const m = s.match(/\/openings?\/([^/?#]+)/i);
    s = m ? decodeURIComponent(m[1]).replace(/[-_]+/g, " ") : "";
  }
  if (!s || s.toLowerCase() === "unknown") s = "Unclassified";
  return s.split(":")[0].trim().slice(0, 40);
}

export function computeStalker(games: RecentGame[], myUsername: string): StalkerInsights {
  const me = myUsername.toLowerCase();
  let wins = 0, losses = 0, draws = 0, whiteWins = 0, whiteGames = 0, blackWins = 0, blackGames = 0;
  const openings = new Map<string, { wins: number; losses: number; draws: number }>();
  const tc = new Map<string, number>();
  const form: ("W"|"L"|"D")[] = [];
  let streak = 0, maxLossStreak = 0;
  let timeoutLosses = 0, resignLosses = 0, knownTermLosses = 0;

  for (const g of games) {
    const playedWhite = (g.white || "").toLowerCase() === me;
    const playedBlack = (g.black || "").toLowerCase() === me;
    if (!playedWhite && !playedBlack) continue;
    const r = g.result;
    let outcome: "W"|"L"|"D" = "D";
    if (r === "1-0") outcome = playedWhite ? "W" : "L";
    else if (r === "0-1") outcome = playedBlack ? "W" : "L";
    else outcome = "D";

    if (outcome === "W") wins++; else if (outcome === "L") losses++; else draws++;
    if (playedWhite) { whiteGames++; if (outcome === "W") whiteWins++; }
    if (playedBlack) { blackGames++; if (outcome === "W") blackWins++; }

    form.push(outcome);
    if (outcome === "L") { streak++; maxLossStreak = Math.max(maxLossStreak, streak); }
    else streak = 0;

    // Termination heuristic from PGN
    if (outcome === "L" && g.pgn) {
      const term = (g.pgn.match(/\[Termination "([^"]+)"\]/i)?.[1] || "").toLowerCase();
      if (term) {
        knownTermLosses++;
        if (/time|forfeit on time|on time/.test(term)) timeoutLosses++;
        if (/resign/.test(term)) resignLosses++;
      }
    }

    const key = cleanOpeningName(g.opening || "");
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

  // Top Repertoire: prioritize openings with both high volume and high winrate.
  // Openings with 0% winrate are excluded when any other opening exists.
  // Always reserve at least one distinct opening for Opening Weakness.
  const nonZeroOpenings = openingsArr.filter(o => o.winRate > 0);
  const topCandidates = nonZeroOpenings.length > 0 ? nonZeroOpenings : openingsArr;
  const topLimit = Math.min(5, Math.max(0, openingsArr.length - 1));
  const topOpenings = [...topCandidates]
    .sort((a, b) => b.count - a.count || b.winRate - a.winRate)
    .slice(0, topLimit);

  // Opening Weakness: lowest winrate openings that are NOT already in Top Repertoire.
  // Prefer sub-50% results, but fall back to the weakest remaining openings so the
  // section still has data. A single recorded game is enough to be considered.
  const topOpeningNames = new Set(topOpenings.map(o => o.name));
  const remainingOpenings = openingsArr.filter(o => !topOpeningNames.has(o.name));
  const losingOpenings = remainingOpenings.filter(o => o.winRate < 0.5);
  const weakestOpenings = [...(losingOpenings.length > 0 ? losingOpenings : remainingOpenings)]
    .sort((a, b) => a.winRate - b.winRate || b.count - a.count)
    .slice(0, 5);
  const trapsUsed = [...openingsArr].filter(o => o.count >= 2 && o.winRate >= 0.6).sort((a,b)=>b.winRate-a.winRate).slice(0,4);
  const fallsInto = [...openingsArr].filter(o => o.count >= 2 && o.winRate <= 0.4).sort((a,b)=>a.winRate-b.winRate).slice(0,4);

  const preferredTimeClass = [...tc.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "blitz";
  const tilt = Math.min(100, Math.round((maxLossStreak / Math.max(total, 1)) * 250));
  const winRate = wins / total;
  const consistency = Math.max(0, Math.round(100 - Math.abs(0.5 - winRate) * 80 - tilt * 0.3));

  // Post-loss: win% in game immediately following a loss
  let plDen = 0, plWin = 0;
  for (let i = 0; i < form.length - 1; i++) if (form[i] === "L") { plDen++; if (form[i+1] === "W") plWin++; }
  const postLoss = plDen ? Math.round((plWin / plDen) * 100) : 50;

  const timeoutsPct = knownTermLosses ? Math.round((timeoutLosses / Math.max(losses, 1)) * 100)
                                       : Math.round((maxLossStreak ? 8 : 4) + (tilt * 0.15));
  const resignsPct = knownTermLosses ? Math.round((resignLosses / Math.max(losses, 1)) * 100)
                                      : Math.round(20 + tilt * 0.2);

  // Player card metrics 0-99
  const concentration = topOpenings.slice(0, 3).reduce((s, o) => s + o.count, 0) / Math.max(total, 1);
  const attack = Math.min(99, Math.round(40 + (trapsUsed.length * 10) + (concentration * 30)));
  const defense = Math.min(99, Math.round(35 + ((1 - resignsPct / 100) * 40) + (consistency * 0.25)));
  const timeM = Math.min(99, Math.round(95 - timeoutsPct * 0.9));
  const mental = Math.min(99, Math.round((100 - tilt) * 0.55 + postLoss * 0.45));
  const ovrBase = winRate * 30 + consistency * 0.2 + (100 - tilt) * 0.15 + Math.min(20, Math.log2(total + 1) * 4);
  const ovr = Math.max(35, Math.min(99, Math.round(50 + (ovrBase - 50) * 0.85)));

  let archetype = "Balanced";
  if (attack >= defense + 10 && attack >= timeM) archetype = "Aggressor";
  else if (defense >= attack + 5 && defense >= 70) archetype = "Fortress";
  else if (timeM < 55) archetype = "Time Trouble";
  else if (mental < 50) archetype = "Tilt-Prone";
  else if (consistency >= 70) archetype = "Steady Grinder";

  const score = Math.min(100, Math.round(
    Math.log2(total + 1) * 8 +
    (1 - Math.abs(0.5 - winRate)) * 25 +
    (consistency * 0.3) +
    (topOpenings.length >= 3 ? 15 : topOpenings.length * 4) +
    (concentration * 25) +
    (tilt * 0.1)
  ));

  const band: Predictability["band"] =
    score <= 30 ? "Unpredictable" : score <= 60 ? "Moderate" : score <= 80 ? "Predictable" : "Very Easy";

  const predictability: Predictability = {
    score, band,
    factors: [
      { icon: "📚", label: "Limited repertoire",
        body: "Selalu memainkan opening yang sama. Mudah disiapkan line spesifik.",
        active: topOpenings.length <= 3 || concentration >= 0.5 },
      { icon: "⚡", label: "Consistent style",
        body: "Bermain dengan pola serupa (agresif/solid). Sudah bisa ditebak.",
        active: consistency >= 60 },
      { icon: "🎯", label: "Recognizable patterns",
        body: "Punya kecenderungan jelas: sacrifice, hindari endgame, dsb.",
        active: trapsUsed.length >= 2 || fallsInto.length >= 2 },
    ],
  };

  const howToBeat: string[] = [];
  if (tilt >= 50 || postLoss <= 40) howToBeat.push("Tekan sejak awal — mental rapuh, sekali kalah dia sulit bangkit.");
  if (resignsPct >= 40) howToBeat.push("Main posisi solid; dia menyerah cepat saat tertekan.");
  if (timeoutsPct >= 25) howToBeat.push("Perpanjang permainan — manajemen waktunya lemah.");
  if (fallsInto.length) howToBeat.push(`Arahkan ke pembukaan rawan: ${fallsInto.slice(0,2).map(f=>f.name).join(", ")}.`);
  if (!howToBeat.length) howToBeat.push("Lawan stabil — gandakan kompleksitas dan perpanjang fase tengah.");

  const hunter: HunterMode = {
    stability: consistency,
    tilt,
    postLoss,
    timeouts: timeoutsPct,
    lossStreak: maxLossStreak,
    resigns: resignsPct,
    howToBeat,
  };

  const assessment: OverallAssessment = buildAssessment(
    myUsername,
    { winRate, consistency, tilt, attack, defense, time: timeM, mental, ovr, total }
  );

  return {
    score, predictability,
    totalGames: total,
    winRate, drawRate: draws / total, lossRate: losses / total,
    whiteWinRate: whiteGames ? whiteWins / whiteGames : 0,
    blackWinRate: blackGames ? blackWins / blackGames : 0,
    tilt, consistency,
    topOpenings, weakestOpenings,
    trapsUsed, fallsInto,
    preferredTimeClass,
    recentForm: form.slice(0, 12),
    playerCard: { ovr, attack, defense, time: timeM, mental, archetype },
    hunter, assessment,
  };
}

function buildAssessment(
  username: string,
  m: { winRate: number; consistency: number; tilt: number; attack: number; defense: number; time: number; mental: number; ovr: number; total: number }
): OverallAssessment {
  const strengths: { title: string; body: string }[] = [];
  const improve: { title: string; body: string }[] = [];
  const training: { title: string; body: string }[] = [];

  if (m.defense >= 65) strengths.push({ title: "Tenacity in Long Conversions",
    body: "Resiliensi tinggi pada partai panjang — sering mengungguli lawan di babak panjang." });
  if (m.mental >= 65) strengths.push({ title: "Mental Endurance",
    body: "Tetap fokus setelah kalah. Rebound cepat pada partai berikutnya." });
  if (m.attack >= 65) strengths.push({ title: "Initiative & Trap Awareness",
    body: "Aktif mencari komplikasi dan mengeksploitasi kelemahan lawan." });
  if (m.consistency >= 60) strengths.push({ title: "Endgame Conversion",
    body: "Mampu menutup posisi menang menjadi kemenangan dengan teknik finishing yang baik." });
  if (!strengths.length) strengths.push({ title: "Foundation",
    body: "Pondasi permainan ada — fokus berikutnya adalah konsistensi dan akurasi taktis." });

  if (m.attack < 55) improve.push({ title: "Suboptimal Development Tactics",
    body: "Pola sering memilih bidak yang menghambat development atau gagal menguasai pusat — kehilangan inisiatif di awal." });
  if (m.tilt >= 50) improve.push({ title: "Tilt Management",
    body: "Setelah kalah, akurasi turun drastis. Ambil jeda atau ganti kontrol waktu untuk reset mental." });
  if (m.time < 60) improve.push({ title: "Clock Management",
    body: "Sering kehabisan waktu di babak kritis — perlu disiplin alokasi waktu per fase." });
  if (m.defense < 55) improve.push({ title: "Neglect of Central Tension",
    body: "Hindari pawn break sentral; lawan diberi waktu menstabilkan posisi. Aktifkan central play lebih awal." });
  if (!improve.length) improve.push({ title: "Inconsistent Piece Coordination",
    body: "Oversight taktis sering muncul dari koordinasi bidak yang kurang aktif." });

  training.push({ title: "Opening Principles",
    body: "Untuk menekan ketidakakuratan di 10-15 langkah pertama." });
  training.push({ title: "Tactical Awareness",
    body: "Mengurangi mistake middlegame pada exchanges dan captures sederhana." });
  if (m.attack < 60) training.push({ title: "Central Control",
    body: "Latih kapan harus aktif di pusat alih-alih maneuver pasif." });
  else training.push({ title: "Endgame Technique",
    body: "Polish konversi posisi menang agar tidak lepas di fase akhir." });

  const summaryBits: string[] = [];
  summaryBits.push(`${username} adalah pemain ${m.ovr >= 75 ? "kuat" : m.ovr >= 60 ? "intermediate" : "berkembang"} dengan OVR ${m.ovr}.`);
  if (m.defense >= 65 && m.mental >= 60)
    summaryBits.push("Mereka unggul dalam mengonversi posisi menang dan menunjukkan ketahanan mental.");
  if (m.attack < 60)
    summaryBits.push("Fase pembukaan kurang presisi untuk naik rating stabil — fokus pada kontrol pusat agresif dan kesadaran taktis di middlegame.");
  else
    summaryBits.push("Pertumbuhan sebaiknya difokuskan pada efisiensi waktu dan disiplin pada posisi tenang.");

  return { summary: summaryBits.join(" "), strengths: strengths.slice(0,3), improve: improve.slice(0,3), training: training.slice(0,3) };
}
