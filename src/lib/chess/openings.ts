/**
 * Small ECO opening book (SAN move sequences). Detection = longest prefix match
 * against the actual move history. Once play leaves the book, the last matched
 * opening is kept.
 */
export type Opening = { eco: string; name: string; variation?: string; moves: string };

const RAW: Opening[] = [
  { eco: "B00", name: "King's Pawn Opening", moves: "e4" },
  { eco: "A40", name: "Queen's Pawn Opening", moves: "d4" },
  { eco: "A10", name: "English Opening", moves: "c4" },
  { eco: "A04", name: "Réti Opening", moves: "Nf3" },
  { eco: "A02", name: "Bird's Opening", moves: "f4" },
  { eco: "A00", name: "Van't Kruijs Opening", moves: "e3" },
  { eco: "A00", name: "Hungarian Opening", moves: "g3" },
  { eco: "A01", name: "Nimzo-Larsen Attack", moves: "b3" },
  // 1.e4 e5
  { eco: "C20", name: "Open Game", moves: "e4 e5" },
  { eco: "C40", name: "King's Knight Opening", moves: "e4 e5 Nf3" },
  { eco: "C44", name: "King's Knight Opening", variation: "Normal Variation", moves: "e4 e5 Nf3 Nc6" },
  { eco: "C41", name: "Philidor Defense", moves: "e4 e5 Nf3 d6" },
  { eco: "C42", name: "Petrov's Defense", moves: "e4 e5 Nf3 Nf6" },
  { eco: "C50", name: "Italian Game", moves: "e4 e5 Nf3 Nc6 Bc4" },
  { eco: "C50", name: "Italian Game", variation: "Giuoco Piano", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5" },
  { eco: "C54", name: "Italian Game", variation: "Giuoco Pianissimo", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3" },
  { eco: "C51", name: "Italian Game", variation: "Evans Gambit", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4" },
  { eco: "C55", name: "Italian Game", variation: "Two Knights Defense", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6" },
  { eco: "C57", name: "Italian Game", variation: "Two Knights, Fried Liver", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7" },
  { eco: "C60", name: "Ruy Lopez", moves: "e4 e5 Nf3 Nc6 Bb5" },
  { eco: "C68", name: "Ruy Lopez", variation: "Morphy Defense", moves: "e4 e5 Nf3 Nc6 Bb5 a6" },
  { eco: "C68", name: "Ruy Lopez", variation: "Exchange Variation", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6" },
  { eco: "C78", name: "Ruy Lopez", variation: "Morphy Defense, Normal", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6" },
  { eco: "C84", name: "Ruy Lopez", variation: "Closed", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7" },
  { eco: "C65", name: "Ruy Lopez", variation: "Berlin Defense", moves: "e4 e5 Nf3 Nc6 Bb5 Nf6" },
  { eco: "C45", name: "Scotch Game", moves: "e4 e5 Nf3 Nc6 d4" },
  { eco: "C46", name: "Three Knights Opening", moves: "e4 e5 Nf3 Nc6 Nc3" },
  { eco: "C47", name: "Four Knights Game", moves: "e4 e5 Nf3 Nc6 Nc3 Nf6" },
  { eco: "C44", name: "Ponziani Opening", moves: "e4 e5 Nf3 Nc6 c3" },
  { eco: "C30", name: "King's Gambit", moves: "e4 e5 f4" },
  { eco: "C33", name: "King's Gambit Accepted", moves: "e4 e5 f4 exf4" },
  { eco: "C25", name: "Vienna Game", moves: "e4 e5 Nc3" },
  { eco: "C23", name: "Bishop's Opening", moves: "e4 e5 Bc4" },
  { eco: "C20", name: "Wayward Queen Attack", moves: "e4 e5 Qh5" },
  { eco: "C21", name: "Center Game", moves: "e4 e5 d4 exd4" },
  // Semi-open
  { eco: "B20", name: "Sicilian Defense", moves: "e4 c5" },
  { eco: "B27", name: "Sicilian Defense", variation: "Open", moves: "e4 c5 Nf3" },
  { eco: "B50", name: "Sicilian Defense", variation: "Modern", moves: "e4 c5 Nf3 d6" },
  { eco: "B54", name: "Sicilian Defense", variation: "Open", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4" },
  { eco: "B90", name: "Sicilian Defense", variation: "Najdorf", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6" },
  { eco: "B70", name: "Sicilian Defense", variation: "Dragon", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6" },
  { eco: "B40", name: "Sicilian Defense", variation: "French Variation", moves: "e4 c5 Nf3 e6" },
  { eco: "B30", name: "Sicilian Defense", variation: "Old Sicilian", moves: "e4 c5 Nf3 Nc6" },
  { eco: "B23", name: "Sicilian Defense", variation: "Closed", moves: "e4 c5 Nc3" },
  { eco: "B22", name: "Sicilian Defense", variation: "Alapin", moves: "e4 c5 c3" },
  { eco: "B21", name: "Sicilian Defense", variation: "Smith-Morra Gambit", moves: "e4 c5 d4 cxd4 c3" },
  { eco: "C00", name: "French Defense", moves: "e4 e6" },
  { eco: "C01", name: "French Defense", variation: "Normal", moves: "e4 e6 d4 d5" },
  { eco: "C02", name: "French Defense", variation: "Advance", moves: "e4 e6 d4 d5 e5" },
  { eco: "C01", name: "French Defense", variation: "Exchange", moves: "e4 e6 d4 d5 exd5" },
  { eco: "C03", name: "French Defense", variation: "Tarrasch", moves: "e4 e6 d4 d5 Nd2" },
  { eco: "C10", name: "French Defense", variation: "Paulsen", moves: "e4 e6 d4 d5 Nc3" },
  { eco: "C15", name: "French Defense", variation: "Winawer", moves: "e4 e6 d4 d5 Nc3 Bb4" },
  { eco: "B10", name: "Caro-Kann Defense", moves: "e4 c6" },
  { eco: "B12", name: "Caro-Kann Defense", variation: "Advance", moves: "e4 c6 d4 d5 e5" },
  { eco: "B13", name: "Caro-Kann Defense", variation: "Exchange", moves: "e4 c6 d4 d5 exd5 cxd5" },
  { eco: "B15", name: "Caro-Kann Defense", variation: "Main Line", moves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4" },
  { eco: "B01", name: "Scandinavian Defense", moves: "e4 d5" },
  { eco: "B01", name: "Scandinavian Defense", variation: "Main Line", moves: "e4 d5 exd5 Qxd5" },
  { eco: "B01", name: "Scandinavian Defense", variation: "Modern", moves: "e4 d5 exd5 Nf6" },
  { eco: "B07", name: "Pirc Defense", moves: "e4 d6 d4 Nf6" },
  { eco: "B06", name: "Modern Defense", moves: "e4 g6" },
  { eco: "B02", name: "Alekhine's Defense", moves: "e4 Nf6" },
  { eco: "B00", name: "Nimzowitsch Defense", moves: "e4 Nc6" },
  { eco: "B00", name: "Owen's Defense", moves: "e4 b6" },
  // 1.d4
  { eco: "D00", name: "Queen's Pawn Game", moves: "d4 d5" },
  { eco: "D02", name: "Queen's Pawn Game", variation: "London System", moves: "d4 d5 Bf4" },
  { eco: "D02", name: "London System", moves: "d4 d5 Nf3 Nf6 Bf4" },
  { eco: "A46", name: "London System", moves: "d4 Nf6 Nf3 e6 Bf4" },
  { eco: "A45", name: "London System", moves: "d4 Nf6 Bf4" },
  { eco: "D06", name: "Queen's Gambit", moves: "d4 d5 c4" },
  { eco: "D20", name: "Queen's Gambit Accepted", moves: "d4 d5 c4 dxc4" },
  { eco: "D30", name: "Queen's Gambit Declined", moves: "d4 d5 c4 e6" },
  { eco: "D35", name: "Queen's Gambit Declined", variation: "Normal Defense", moves: "d4 d5 c4 e6 Nc3 Nf6" },
  { eco: "D10", name: "Slav Defense", moves: "d4 d5 c4 c6" },
  { eco: "D43", name: "Semi-Slav Defense", moves: "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6" },
  { eco: "D08", name: "Albin Countergambit", moves: "d4 d5 c4 e5" },
  { eco: "D07", name: "Chigorin Defense", moves: "d4 d5 c4 Nc6" },
  { eco: "A45", name: "Indian Defense", moves: "d4 Nf6" },
  { eco: "A50", name: "Indian Defense", moves: "d4 Nf6 c4" },
  { eco: "E60", name: "King's Indian Defense", moves: "d4 Nf6 c4 g6" },
  { eco: "E61", name: "King's Indian Defense", moves: "d4 Nf6 c4 g6 Nc3 Bg7" },
  { eco: "E70", name: "King's Indian Defense", variation: "Normal", moves: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6" },
  { eco: "D80", name: "Grünfeld Defense", moves: "d4 Nf6 c4 g6 Nc3 d5" },
  { eco: "E20", name: "Nimzo-Indian Defense", moves: "d4 Nf6 c4 e6 Nc3 Bb4" },
  { eco: "E12", name: "Queen's Indian Defense", moves: "d4 Nf6 c4 e6 Nf3 b6" },
  { eco: "E00", name: "Catalan Opening", moves: "d4 Nf6 c4 e6 g3" },
  { eco: "E10", name: "Bogo-Indian Defense", moves: "d4 Nf6 c4 e6 Nf3 Bb4+" },
  { eco: "A56", name: "Benoni Defense", moves: "d4 Nf6 c4 c5" },
  { eco: "A57", name: "Benko Gambit", moves: "d4 Nf6 c4 c5 d5 b5" },
  { eco: "A80", name: "Dutch Defense", moves: "d4 f5" },
  { eco: "A43", name: "Old Benoni Defense", moves: "d4 c5" },
  { eco: "A40", name: "Englund Gambit", moves: "d4 e5" },
  // English / Réti
  { eco: "A20", name: "English Opening", variation: "King's English", moves: "c4 e5" },
  { eco: "A30", name: "English Opening", variation: "Symmetrical", moves: "c4 c5" },
  { eco: "A15", name: "English Opening", variation: "Anglo-Indian", moves: "c4 Nf6" },
  { eco: "A06", name: "Réti Opening", moves: "Nf3 d5" },
  { eco: "A09", name: "Réti Opening", variation: "Réti Gambit", moves: "Nf3 d5 c4" },
  // Extra coverage
  { eco: "B07", name: "Pirc Defense", moves: "e4 d6" },
  { eco: "B00", name: "St. George Defense", moves: "e4 a6" },
  { eco: "B00", name: "Borg Defense", moves: "e4 g5" },
  { eco: "B00", name: "Carr Defense", moves: "e4 h6" },
  { eco: "B00", name: "Duras Gambit", moves: "e4 f5" },
  { eco: "B00", name: "Ware Defense", moves: "e4 a5" },
  { eco: "C20", name: "King's Pawn Game", variation: "Bongcloud Attack", moves: "e4 e5 Ke2" },
  { eco: "C20", name: "King's Pawn Game", variation: "Leonardis Variation", moves: "e4 e5 d3" },
  { eco: "C20", name: "King's Pawn Game", variation: "Alapin Opening", moves: "e4 e5 Ne2" },
  { eco: "C40", name: "Damiano Defense", moves: "e4 e5 Nf3 f6" },
  { eco: "C40", name: "Elephant Gambit", moves: "e4 e5 Nf3 d5" },
  { eco: "C40", name: "Latvian Gambit", moves: "e4 e5 Nf3 f5" },
  { eco: "C40", name: "McConnell Defense", moves: "e4 e5 Nf3 Qf6" },
  { eco: "C44", name: "King's Knight Opening", variation: "Inverted Hungarian", moves: "e4 e5 Nf3 Nc6 Be2" },
  { eco: "C46", name: "King's Knight Opening", variation: "Normal, d3", moves: "e4 e5 Nf3 Nc6 d3" },
  { eco: "C50", name: "Italian Game", variation: "Hungarian Defense", moves: "e4 e5 Nf3 Nc6 Bc4 Be7" },
  { eco: "C50", name: "Italian Game", variation: "Blackburne Shilling Gambit", moves: "e4 e5 Nf3 Nc6 Bc4 Nd4" },
  { eco: "C53", name: "Italian Game", variation: "Classical, Main Line", moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4" },
  { eco: "C59", name: "Italian Game", variation: "Two Knights, Knight Attack", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5" },
  { eco: "C55", name: "Italian Game", variation: "Two Knights, Modern Bishop's Opening", moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 d3" },
  { eco: "C70", name: "Ruy Lopez", variation: "Morphy Defense, Columbus", moves: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4" },
  { eco: "C67", name: "Ruy Lopez", variation: "Berlin Defense, Rio Gambit", moves: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4" },
  { eco: "C61", name: "Ruy Lopez", variation: "Bird's Defense", moves: "e4 e5 Nf3 Nc6 Bb5 Nd4" },
  { eco: "C64", name: "Ruy Lopez", variation: "Classical", moves: "e4 e5 Nf3 Nc6 Bb5 Bc5" },
  { eco: "C63", name: "Ruy Lopez", variation: "Schliemann Defense", moves: "e4 e5 Nf3 Nc6 Bb5 f5" },
  { eco: "C62", name: "Ruy Lopez", variation: "Steinitz Defense", moves: "e4 e5 Nf3 Nc6 Bb5 d6" },
  { eco: "C45", name: "Scotch Game", variation: "Main Line", moves: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4" },
  { eco: "C44", name: "Scotch Gambit", moves: "e4 e5 Nf3 Nc6 d4 exd4 Bc4" },
  { eco: "C42", name: "Petrov's Defense", variation: "Classical", moves: "e4 e5 Nf3 Nf6 Nxe5 d6" },
  { eco: "C41", name: "Philidor Defense", variation: "Exchange", moves: "e4 e5 Nf3 d6 d4 exd4" },
  { eco: "C26", name: "Vienna Game", variation: "Falkbeer", moves: "e4 e5 Nc3 Nf6" },
  { eco: "C25", name: "Vienna Game", variation: "Max Lange Defense", moves: "e4 e5 Nc3 Nc6" },
  { eco: "C24", name: "Bishop's Opening", variation: "Berlin Defense", moves: "e4 e5 Bc4 Nf6" },
  { eco: "B51", name: "Sicilian Defense", variation: "Moscow", moves: "e4 c5 Nf3 d6 Bb5+" },
  { eco: "B53", name: "Sicilian Defense", variation: "Open, Chekhover", moves: "e4 c5 Nf3 d6 d4 cxd4 Qxd4" },
  { eco: "B56", name: "Sicilian Defense", variation: "Classical", moves: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6" },
  { eco: "B32", name: "Sicilian Defense", variation: "Open", moves: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4" },
  { eco: "B33", name: "Sicilian Defense", variation: "Sveshnikov", moves: "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5" },
  { eco: "B31", name: "Sicilian Defense", variation: "Rossolimo", moves: "e4 c5 Nf3 Nc6 Bb5" },
  { eco: "B41", name: "Sicilian Defense", variation: "Kan", moves: "e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6" },
  { eco: "B44", name: "Sicilian Defense", variation: "Taimanov", moves: "e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6" },
  { eco: "B27", name: "Sicilian Defense", variation: "Hyperaccelerated Dragon", moves: "e4 c5 Nf3 g6" },
  { eco: "B20", name: "Sicilian Defense", variation: "Bowdler Attack", moves: "e4 c5 Bc4" },
  { eco: "B20", name: "Sicilian Defense", variation: "Wing Gambit", moves: "e4 c5 b4" },
  { eco: "B21", name: "Sicilian Defense", variation: "Grand Prix Attack", moves: "e4 c5 f4" },
  { eco: "C11", name: "French Defense", variation: "Classical", moves: "e4 e6 d4 d5 Nc3 Nf6" },
  { eco: "C10", name: "French Defense", variation: "Rubinstein", moves: "e4 e6 d4 d5 Nc3 dxe4" },
  { eco: "C00", name: "French Defense", variation: "Knight Variation", moves: "e4 e6 Nf3" },
  { eco: "B11", name: "Caro-Kann Defense", variation: "Two Knights Attack", moves: "e4 c6 Nc3 d5 Nf3" },
  { eco: "B10", name: "Caro-Kann Defense", variation: "Hillbilly Attack", moves: "e4 c6 Bc4" },
  { eco: "B12", name: "Caro-Kann Defense", variation: "Advance, Main Line", moves: "e4 c6 d4 d5 e5 Bf5" },
  { eco: "B18", name: "Caro-Kann Defense", variation: "Classical", moves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5" },
  { eco: "B01", name: "Scandinavian Defense", variation: "Main Line, Mieses", moves: "e4 d5 exd5 Qxd5 Nc3 Qa5" },
  { eco: "B01", name: "Scandinavian Defense", variation: "Valencian", moves: "e4 d5 exd5 Qxd5 Nc3 Qd8" },
  { eco: "B01", name: "Scandinavian Defense", variation: "Gubinsky-Melts", moves: "e4 d5 exd5 Qxd5 Nc3 Qd6" },
  { eco: "B03", name: "Alekhine's Defense", variation: "Four Pawns Attack", moves: "e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4" },
  { eco: "B04", name: "Alekhine's Defense", variation: "Modern", moves: "e4 Nf6 e5 Nd5 d4 d6 Nf3" },
  { eco: "B06", name: "Modern Defense", variation: "Standard", moves: "e4 g6 d4 Bg7" },
  { eco: "D00", name: "Queen's Pawn Game", variation: "Colle System", moves: "d4 d5 e3" },
  { eco: "D02", name: "Queen's Pawn Game", variation: "Zukertort", moves: "d4 d5 Nf3" },
  { eco: "D00", name: "Queen's Pawn Game", variation: "Levitsky Attack", moves: "d4 d5 Bg5" },
  { eco: "D00", name: "Blackmar-Diemer Gambit", moves: "d4 d5 e4" },
  { eco: "D00", name: "Queen's Pawn Game", variation: "Accelerated London", moves: "d4 d5 Nc3" },
  { eco: "A40", name: "Horwitz Defense", moves: "d4 e6" },
  { eco: "A40", name: "Modern Defense", moves: "d4 g6" },
  { eco: "A41", name: "Old Indian Defense", moves: "d4 d6" },
  { eco: "A46", name: "Indian Defense", variation: "Knights Variation", moves: "d4 Nf6 Nf3" },
  { eco: "A45", name: "Trompowsky Attack", moves: "d4 Nf6 Bg5" },
  { eco: "E00", name: "Indian Defense", variation: "Normal", moves: "d4 Nf6 c4 e6" },
  { eco: "D37", name: "Queen's Gambit Declined", variation: "Three Knights", moves: "d4 d5 c4 e6 Nc3 Nf6 Nf3" },
  { eco: "D53", name: "Queen's Gambit Declined", variation: "Orthodox", moves: "d4 d5 c4 e6 Nc3 Nf6 Bg5" },
  { eco: "D31", name: "Queen's Gambit Declined", variation: "Queen's Knight", moves: "d4 d5 c4 e6 Nc3" },
  { eco: "D11", name: "Slav Defense", variation: "Modern", moves: "d4 d5 c4 c6 Nf3" },
  { eco: "D15", name: "Slav Defense", variation: "Main Line", moves: "d4 d5 c4 c6 Nf3 Nf6 Nc3" },
  { eco: "D21", name: "Queen's Gambit Accepted", variation: "Normal", moves: "d4 d5 c4 dxc4 Nf3" },
  { eco: "A84", name: "Dutch Defense", variation: "Normal", moves: "d4 f5 c4" },
  { eco: "A21", name: "English Opening", variation: "Reversed Sicilian", moves: "c4 e5 Nc3" },
  { eco: "A13", name: "English Opening", variation: "Agincourt Defense", moves: "c4 e6" },
  { eco: "A10", name: "English Opening", variation: "Great Snake", moves: "c4 g6" },
  { eco: "A04", name: "Zukertort Opening", variation: "Kingside Fianchetto", moves: "Nf3 g6" },
  { eco: "A05", name: "Zukertort Opening", variation: "Symmetrical", moves: "Nf3 Nf6" },
  { eco: "A04", name: "Zukertort Opening", variation: "Sicilian Invitation", moves: "Nf3 c5" },
  { eco: "A00", name: "Mieses Opening", moves: "d3" },
  { eco: "A00", name: "Van Geet Opening", moves: "Nc3" },
  { eco: "A00", name: "Polish Opening", moves: "b4" },
  { eco: "A00", name: "Grob Opening", moves: "g4" },
];

import { Chess } from "chess.js";

type BookEntry = Opening & { seq: string[] };
const BOOK: BookEntry[] = RAW.map((o) => ({ ...o, seq: o.moves.split(" ") }));

/** Strip check/mate/annotation symbols so "Bb4+" matches "Bb4". */
const norm = (s: string) => s.replace(/[+#!?]/g, "");
/** Position key without move counters (detects transpositions). */
const posKey = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

let POS_INDEX: Map<string, BookEntry> | null = null;
function positionIndex() {
  if (POS_INDEX) return POS_INDEX;
  POS_INDEX = new Map();
  for (const o of BOOK) {
    const c = new Chess();
    try { for (const m of o.seq) c.move(m); } catch { continue; }
    const k = posKey(c.fen());
    const prev = POS_INDEX.get(k);
    if (!prev || o.seq.length > prev.seq.length) POS_INDEX.set(k, o);
  }
  return POS_INDEX;
}

export type DetectedOpening = Opening & {
  /** Ply (1-based) of the last move that matched the book. */
  ply: number;
  /** True when the latest move is still inside the book. */
  inBook: boolean;
};

/**
 * Re-evaluates the full move history from move 1 on every call.
 * For each ply it looks up the resulting position in the book (exact sequence
 * or transposition) and keeps the deepest match. After leaving theory the last
 * recognised opening is kept with inBook = false.
 */
export function detectOpening(history: string[]): DetectedOpening | null {
  const idx = positionIndex();
  const c = new Chess();
  let best: { o: BookEntry; ply: number } | null = null;
  for (let i = 0; i < history.length; i++) {
    try { c.move(norm(history[i])); } catch { break; }
    const hit = idx.get(posKey(c.fen()));
    if (hit) best = { o: hit, ply: i + 1 };
  }
  if (!best) return null;
  const { seq: _seq, ...rest } = best.o;
  return { ...rest, ply: best.ply, inBook: best.ply === history.length };
}

export function formatOpening(o: Opening | null) {
  if (!o) return "";
  return o.variation ? `${o.name}: ${o.variation}` : o.name;
}
