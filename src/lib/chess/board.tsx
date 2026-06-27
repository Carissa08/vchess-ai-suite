import { Chess } from "chess.js";

// Unicode chess pieces (filled black for dark pieces, outline white for light)
const PIECE_GLYPH: Record<string, string> = {
  P: "♙", N: "♘", B: "♗", R: "♖", Q: "♕", K: "♔",
  p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚",
};

type Props = {
  fen?: string;
  size?: number;
  flipped?: boolean;
  highlight?: { from?: string; to?: string };
  showCoords?: boolean;
  className?: string;
};

/** Pure 8x8 chess board rendered in SVG-like grid with crisp black/white squares. */
export function ChessBoard({
  fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  size = 480,
  flipped = false,
  highlight,
  showCoords = true,
  className = "",
}: Props) {
  const chess = new Chess();
  try { chess.load(fen); } catch { /* invalid */ }
  const board = chess.board(); // 8x8 from rank 8->1

  const ranks = flipped ? [...Array(8)].map((_, i) => i) : [...Array(8)].map((_, i) => 7 - i);
  const files = flipped ? [...Array(8)].map((_, i) => 7 - i) : [...Array(8)].map((_, i) => i);
  const square = size / 8;
  const fileLetters = ["a","b","c","d","e","f","g","h"];

  return (
    <div
      className={`relative inline-block rounded-lg overflow-hidden ring-1 ring-border shadow-2xl ${className}`}
      style={{ width: size, height: size, background: "#312e2b", padding: 2, borderRadius: 6 }}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {ranks.map((rIdx) =>
          files.map((fIdx) => {
            const piece = board[7 - rIdx][fIdx];
            const isLight = (rIdx + fIdx) % 2 === 1;
            const algebraic = `${fileLetters[fIdx]}${rIdx + 1}`;
            const isHL = highlight?.from === algebraic || highlight?.to === algebraic;
            const glyph = piece ? PIECE_GLYPH[piece.color === "w" ? piece.type.toUpperCase() : piece.type] : "";
            return (
              <div
                key={algebraic}
                className={`relative flex items-center justify-center ${isLight ? "cb-square-light" : "cb-square-dark"}`}
                style={{ fontSize: square * 0.78 }}
              >
                {isHL && (
                  <div className="absolute inset-0" style={{ background: "color-mix(in oklab, var(--cyan) 35%, transparent)" }} />
                )}
                {glyph && (
                  <span
                    className="cb-piece select-none"
                    style={{ color: piece?.color === "w" ? "#ffffff" : "#0a0a0a", textShadow: piece?.color === "w" ? "0 0 1px #000, 0 1px 2px rgba(0,0,0,.6)" : "0 0 1px #fff" }}
                  >
                    {glyph}
                  </span>
                )}
                {showCoords && fIdx === (flipped ? 7 : 0) && (
                  <span className="absolute top-0.5 left-1 text-[10px] font-mono opacity-50" style={{ color: isLight ? "#222" : "#ddd" }}>
                    {rIdx + 1}
                  </span>
                )}
                {showCoords && rIdx === (flipped ? 7 : 0) && (
                  <span className="absolute bottom-0.5 right-1 text-[10px] font-mono opacity-50" style={{ color: isLight ? "#222" : "#ddd" }}>
                    {fileLetters[fIdx]}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
