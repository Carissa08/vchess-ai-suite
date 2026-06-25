import { Chess } from "chess.js";

export type ReplayMeta = {
  event?: string;
  site?: string;
  white: string;
  black: string;
  result?: string;
  startFen?: string;
  date?: string;
};

/** Build a clean PGN from a starting FEN + SAN history. */
export function buildPgn(meta: ReplayMeta, sanMoves: string[]): string {
  const c = new Chess();
  if (meta.startFen) {
    try { c.load(meta.startFen); } catch { /* fall back to standard */ }
  }
  for (const san of sanMoves) {
    try { c.move(san); } catch { break; }
  }
  c.header(
    "Event", meta.event || "VchessAI",
    "Site", meta.site || "https://vchess.ai",
    "Date", meta.date || new Date().toISOString().slice(0, 10).replace(/-/g, "."),
    "White", meta.white,
    "Black", meta.black,
    "Result", meta.result || "*",
  );
  if (meta.startFen && meta.startFen !== "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1") {
    c.header("FEN", meta.startFen, "SetUp", "1");
  }
  return c.pgn();
}

export function downloadPgn(filename: string, pgn: string) {
  const blob = new Blob([pgn], { type: "application/x-chess-pgn;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".pgn") ? filename : `${filename}.pgn`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 200);
}

export async function sharePgn(title: string, pgn: string) {
  // Prefer Web Share API w/ file
  try {
    const file = new File([pgn], `${slugify(title)}.pgn`, { type: "application/x-chess-pgn" });
    if (typeof navigator !== "undefined" && (navigator as any).canShare?.({ files: [file] })) {
      await (navigator as any).share({ title, text: title, files: [file] });
      return "share";
    }
  } catch { /* fall through */ }
  // Fallback: copy to clipboard
  try {
    await navigator.clipboard.writeText(pgn);
    return "clipboard";
  } catch {
    return "none";
  }
}

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "vchess-replay";
}
