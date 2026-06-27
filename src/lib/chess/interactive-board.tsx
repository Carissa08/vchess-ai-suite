import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";

const PIECE_GLYPH: Record<string, string> = {
  P: "♙", N: "♘", B: "♗", R: "♖", Q: "♕", K: "♔",
  p: "♟", n: "♞", b: "♝", r: "♜", q: "♛", k: "♚",
};

const FILES = ["a","b","c","d","e","f","g","h"];

export type LegalMove = { from: string; to: string; promotion?: "q"|"r"|"b"|"n" };

type Props = {
  fen: string;
  size?: number;
  flipped?: boolean;
  highlight?: { from?: string; to?: string };
  showCoords?: boolean;
  className?: string;
  /** Side the human controls. Other side cannot be picked up. */
  playerSide?: "w" | "b" | "both";
  /** Called when player completes a legal move. Returns false to cancel UI update. */
  onMove?: (mv: LegalMove) => boolean | void;
};

export function InteractiveBoard({
  fen, size = 420, flipped = false, highlight, showCoords = true, className = "",
  playerSide = "both", onMove,
}: Props) {
  const chess = useMemo(() => { const c = new Chess(); try { c.load(fen); } catch { /* noop */ } return c; }, [fen]);
  const [selected, setSelected] = useState<string | null>(null);
  const [hoverDests, setHoverDests] = useState<string[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setSelected(null); setHoverDests([]); }, [fen]);

  const ranks = flipped ? [...Array(8)].map((_, i) => i) : [...Array(8)].map((_, i) => 7 - i);
  const files = flipped ? [...Array(8)].map((_, i) => 7 - i) : [...Array(8)].map((_, i) => i);
  const sq = size / 8;
  const board = chess.board();

  function pickSquare(s: string) {
    const piece = chess.get(s as any);
    if (selected) {
      if (s === selected) { setSelected(null); setHoverDests([]); return; }
      // Try to move
      const legal = chess.moves({ square: selected as any, verbose: true }) as any[];
      const target = legal.find((m) => m.to === s);
      if (target) {
        const mv: LegalMove = { from: selected, to: s, promotion: target.promotion };
        const ok = onMove?.(mv);
        setSelected(null); setHoverDests([]);
        if (ok === false) return;
        return;
      }
      // Reselect another own piece
      if (piece && (playerSide === "both" || piece.color === playerSide) && piece.color === chess.turn()) {
        setSelected(s);
        setHoverDests((chess.moves({ square: s as any, verbose: true }) as any[]).map(m => m.to));
        return;
      }
      setSelected(null); setHoverDests([]);
    } else {
      if (!piece) return;
      if (playerSide !== "both" && piece.color !== playerSide) return;
      if (piece.color !== chess.turn()) return;
      setSelected(s);
      setHoverDests((chess.moves({ square: s as any, verbose: true }) as any[]).map(m => m.to));
    }
  }

  return (
    <div
      ref={boardRef}
      className={`relative inline-block rounded-lg overflow-hidden ring-1 ring-border shadow-2xl select-none ${className}`}
      style={{ width: size, height: size, background: "#312e2b", padding: 2, borderRadius: 6 }}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {ranks.map((rIdx) =>
          files.map((fIdx) => {
            const piece = board[7 - rIdx][fIdx];
            const isLight = (rIdx + fIdx) % 2 === 1;
            const algebraic = `${FILES[fIdx]}${rIdx + 1}`;
            const isSel = selected === algebraic;
            const isDest = hoverDests.includes(algebraic);
            const isHL = highlight?.from === algebraic || highlight?.to === algebraic;
            const glyph = piece ? PIECE_GLYPH[piece.color === "w" ? piece.type.toUpperCase() : piece.type] : "";
            return (
              <button
                type="button"
                key={algebraic}
                onClick={() => pickSquare(algebraic)}
                className={`relative flex items-center justify-center cursor-pointer ${isLight ? "cb-square-light" : "cb-square-dark"}`}
                style={{ fontSize: sq * 0.78 }}
              >
                {isHL && <div className="absolute inset-0" style={{ background: "color-mix(in oklab, var(--cyan) 30%, transparent)" }} />}
                {isSel && <div className="absolute inset-0" style={{ background: "color-mix(in oklab, var(--magenta) 35%, transparent)" }} />}
                {isDest && !piece && (
                  <div className="absolute" style={{ width: sq * 0.28, height: sq * 0.28, borderRadius: "50%", background: "color-mix(in oklab, var(--cyan) 60%, transparent)" }} />
                )}
                {isDest && piece && (
                  <div className="absolute inset-1 rounded" style={{ boxShadow: "inset 0 0 0 3px color-mix(in oklab, var(--magenta) 70%, transparent)" }} />
                )}
                {glyph && (
                  <span className="cb-piece select-none relative" style={{ color: piece?.color === "w" ? "#fff" : "#0a0a0a", textShadow: piece?.color === "w" ? "0 0 1px #000, 0 1px 2px rgba(0,0,0,.6)" : "0 0 1px #fff" }}>
                    {glyph}
                  </span>
                )}
                {showCoords && fIdx === (flipped ? 7 : 0) && (
                  <span className="absolute top-0.5 left-1 text-[10px] font-mono opacity-50" style={{ color: isLight ? "#222" : "#ddd" }}>{rIdx + 1}</span>
                )}
                {showCoords && rIdx === (flipped ? 7 : 0) && (
                  <span className="absolute bottom-0.5 right-1 text-[10px] font-mono opacity-50" style={{ color: isLight ? "#222" : "#ddd" }}>{FILES[fIdx]}</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
