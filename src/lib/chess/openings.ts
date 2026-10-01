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
];

const BOOK = RAW.map((o) => ({ ...o, seq: o.moves.split(" ") }));

/** Strip check/mate/annotation symbols so "Bb4+" matches "Bb4". */
const norm = (s: string) => s.replace(/[+#!?]/g, "");

export function detectOpening(history: string[]): (Opening & { ply: number }) | null {
  const h = history.map(norm);
  let best: (typeof BOOK)[number] | null = null;
  for (const o of BOOK) {
    if (o.seq.length > h.length) continue;
    if (best && o.seq.length <= best.seq.length) continue;
    if (o.seq.every((m, i) => norm(m) === h[i])) best = o;
  }
  if (!best) return null;
  const { seq, ...rest } = best;
  return { ...rest, ply: seq.length };
}

export function formatOpening(o: Opening | null) {
  if (!o) return "";
  return o.variation ? `${o.name}: ${o.variation}` : o.name;
}
