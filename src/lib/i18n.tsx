import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "id" | "en";

const dict = {
  // nav
  nav_analyze: { id: "Analisis", en: "Analyze" },
  nav_play: { id: "Main vs Bot", en: "Play vs Bot" },
  nav_match: { id: "Tanding Rating", en: "Rated Match" },
  nav_puzzles: { id: "Puzzle", en: "Puzzles" },
  nav_twin: { id: "Twin Bot", en: "Twin Bot" },
  nav_h2h: { id: "H2H", en: "H2H" },
  nav_nemesis: { id: "Nemesis", en: "Nemesis" },
  nav_insights: { id: "Insights", en: "Insights" },
  nav_coach: { id: "AI Coach", en: "AI Coach" },
  nav_import: { id: "Impor", en: "Import" },
  nav_stalker: { id: "Stalker", en: "Stalker" },
  nav_study: { id: "Study", en: "Study" },
  nav_social: { id: "Feed", en: "Feed" },
  nav_friends: { id: "Teman", en: "Friends" },
  nav_profile: { id: "Profil", en: "Profile" },
  nav_leaderboard: { id: "Leaderboard", en: "Leaderboard" },
  nav_find: { id: "Cari Lawan", en: "Find Opponent" },
  nav_signin: { id: "Masuk", en: "Sign in" },
  nav_signout: { id: "Keluar", en: "Sign out" },

  // hero
  hero_eyebrow: { id: "Next-Generation AI Chess Platform", en: "Next-Generation AI Chess Platform" },
  hero_title: { id: "Catur Anda, dibaca oleh AI.", en: "Your chess, decoded by AI." },
  hero_sub: {
    id: "Stockfish + AI dalam satu platform. Analisis PGN, impor Chess.com & Lichess, pelacakan psikologis Stalker Score, dan coach pribadi 24/7.",
    en: "Stockfish + AI in one platform. Analyze PGN, import Chess.com & Lichess, psychological Stalker Score, and a personal coach 24/7.",
  },
  hero_cta_analyze: { id: "Analisis Game", en: "Analyze a Game" },
  hero_cta_coach: { id: "Buka AI Coach", en: "Open AI Coach" },
  hero_cta_import: { id: "Impor Akun", en: "Import Account" },

  // features
  feat_title: { id: "Satu ekosistem, tujuh kekuatan", en: "One ecosystem, seven powers" },
  feat_analyzer_t: { id: "PGN & FEN Analyzer", en: "PGN & FEN Analyzer" },
  feat_analyzer_d: { id: "Tempel game apapun, dapatkan klasifikasi langkah, grafik evaluasi, dan review AI hybrid.", en: "Paste any game, get move classification, eval graph, and hybrid AI review." },
  feat_import_t: { id: "Impor Chess.com & Lichess", en: "Chess.com & Lichess Import" },
  feat_import_d: { id: "Otomatis tarik riwayat — Bullet, Blitz, Rapid, Classical — lalu regenerasi dashboard analitik Anda.", en: "Auto-pull history — Bullet, Blitz, Rapid, Classical — and regenerate your dashboard." },
  feat_stalker_t: { id: "Stalker Score™", en: "Stalker Score™" },
  feat_stalker_d: { id: "Tilt, time pressure, panic move, dan repertoire opening lawan dipetakan oleh AI.", en: "Tilt, time pressure, panic moves, and opponent opening repertoire mapped by AI." },
  feat_coach_t: { id: "AI Coach Personal", en: "Personal AI Coach" },
  feat_coach_d: { id: "Enam kepribadian coach — dari Friendly Beginner sampai Elite Professional — siap chat real-time.", en: "Six coach personalities — Friendly Beginner to Elite Professional — chat in real-time." },
  feat_profile_t: { id: "Profil & Kartu Share", en: "Profile & Share Card" },
  feat_profile_d: { id: "Profil publik di /u/username dengan kartu yang bisa diunduh & dibagikan.", en: "Public profile at /u/username with a downloadable share card." },
  feat_opening_t: { id: "Opening Repertoire Map", en: "Opening Repertoire Map" },
  feat_opening_d: { id: "Lihat pembukaan favorit Anda & deteksi kelemahan untuk persiapan lawan.", en: "See your favorite openings & detect weak lines for opponent prep." },
  feat_psych_t: { id: "Psychological Insight", en: "Psychological Insight" },
  feat_psych_d: { id: "Stabilitas emosi, perilaku risiko, dan konsistensi performa diukur per game.", en: "Emotional stability, risk behavior, and consistency measured per game." },

  // analyzer
  an_title: { id: "Analisis PGN / FEN", en: "Analyze PGN / FEN" },
  an_sub: { id: "Tempel PGN, unggah file .pgn, atau masukkan FEN. Kami klasifikasikan setiap langkah dan minta AI menjelaskannya.", en: "Paste PGN, upload .pgn, or enter FEN. Every move is classified and explained by AI." },
  an_paste: { id: "Tempel PGN di sini…", en: "Paste PGN here…" },
  an_upload: { id: "Unggah .pgn", en: "Upload .pgn" },
  an_run: { id: "Jalankan Analisis", en: "Run Analysis" },
  an_running: { id: "Menganalisis…", en: "Analyzing…" },
  an_save: { id: "Simpan ke Library", en: "Save to Library" },
  an_eval: { id: "Grafik Evaluasi", en: "Evaluation Graph" },
  an_moves: { id: "Daftar Langkah", en: "Move List" },
  an_review: { id: "Review AI", en: "AI Review" },
  an_loadsample: { id: "Muat contoh game", en: "Load sample game" },

  // coach
  coach_title: { id: "AI Coach Anda", en: "Your AI Coach" },
  coach_sub: { id: "Tanya apa pun: strategi, opening, evaluasi posisi, rekomendasi latihan.", en: "Ask anything: strategy, openings, position evaluation, training plans." },
  coach_send: { id: "Kirim", en: "Send" },
  coach_placeholder: { id: "Tanya coach Anda…", en: "Ask your coach…" },
  coach_personality: { id: "Kepribadian Coach", en: "Coach Personality" },

  // import
  imp_title: { id: "Impor Akun Online", en: "Import Online Account" },
  imp_sub: { id: "Sambungkan akun Chess.com atau Lichess Anda — kami tarik statistik dan game terbaru.", en: "Link your Chess.com or Lichess account — we pull stats and recent games." },
  imp_chesscom: { id: "Username Chess.com", en: "Chess.com username" },
  imp_lichess: { id: "Username Lichess", en: "Lichess username" },
  imp_pull: { id: "Tarik Data", en: "Pull Data" },
  imp_pulling: { id: "Menarik…", en: "Pulling…" },

  // stalker
  st_title: { id: "Stalker Mode", en: "Stalker Mode" },
  st_sub: { id: "Cari lawan di Chess.com atau Lichess — kami petakan repertoire opening, gaya, dan kelemahannya.", en: "Search any opponent on Chess.com or Lichess — we map their repertoire, style, and weaknesses." },
  st_search: { id: "Stalk", en: "Stalk" },

  // profile
  prof_saved: { id: "Game Tersimpan", en: "Saved Games" },
  prof_history: { id: "Riwayat Stalker", en: "Stalker History" },
  prof_coach_pref: { id: "Preferensi Coach", en: "Coach Preference" },
  prof_share: { id: "Kartu Profil Anda", en: "Your Profile Card" },
  prof_download: { id: "Unduh PNG", en: "Download PNG" },
  prof_copylink: { id: "Salin Link", en: "Copy Link" },

  // auth
  auth_signin: { id: "Masuk ke VchessAI", en: "Sign in to VchessAI" },
  auth_signup: { id: "Buat Akun", en: "Create Account" },
  auth_email: { id: "Email", en: "Email" },
  auth_password: { id: "Kata Sandi", en: "Password" },
  auth_google: { id: "Lanjut dengan Google", en: "Continue with Google" },
  auth_toggle_signup: { id: "Belum punya akun? Daftar", en: "No account? Sign up" },
  auth_toggle_signin: { id: "Sudah punya akun? Masuk", en: "Have an account? Sign in" },

  // shared
  loading: { id: "Memuat…", en: "Loading…" },
  empty: { id: "Belum ada data.", en: "No data yet." },
} as const;

export type DictKey = keyof typeof dict;

type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (k: DictKey) => string };
const I18nCtx = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("id");
  useEffect(() => {
    const stored = typeof window !== "undefined" ? (localStorage.getItem("vchess-lang") as Lang | null) : null;
    if (stored === "id" || stored === "en") setLangState(stored);
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    if (typeof window !== "undefined") localStorage.setItem("vchess-lang", l);
  };
  const t = (k: DictKey) => dict[k][lang];
  return <I18nCtx.Provider value={{ lang, setLang, t }}>{children}</I18nCtx.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nCtx);
  if (!ctx) throw new Error("useI18n outside I18nProvider");
  return ctx;
}
