/**
 * Stockfish engine manager (client-only). Single-thread fallback engine
 * loaded from CDN via a Web Worker — works without COOP/COEP headers.
 * Public API:
 *   const sf = await getEngine();
 *   sf.setSkill(10);                      // 0..20
 *   const info = await sf.evaluate(fen, { depth: 14 });
 *   const move = await sf.bestMove(fen, { movetime: 1500 });
 *   sf.dispose();
 */

export type EvalInfo = {
  depth: number;
  scoreCp: number;        // centipawns from side-to-move POV
  scoreWhiteCp: number;   // normalized to White's POV
  mate?: number;          // moves to mate if any
  pv: string[];           // principal variation (UCI moves)
  bestMove?: string;
  nps?: number;
};

class Engine {
  private worker: Worker;
  private ready = false;
  private initing: Promise<void> | null = null;
  private busy: Promise<unknown> = Promise.resolve();
  private listeners: ((line: string) => void)[] = [];

  constructor() {
    this.worker = new Worker("/stockfish-worker.js");
    this.worker.onmessage = (e: MessageEvent<string>) => {
      const line = e.data;
      for (const l of this.listeners) l(line);
    };
  }

  private send(cmd: string) { this.worker.postMessage(cmd); }

  private waitFor(predicate: (line: string) => boolean, timeoutMs = 15000): Promise<string> {
    return new Promise((resolve, reject) => {
      const to = setTimeout(() => { off(); reject(new Error("engine timeout")); }, timeoutMs);
      const handler = (line: string) => {
        if (predicate(line)) { clearTimeout(to); off(); resolve(line); }
      };
      const off = () => { this.listeners = this.listeners.filter(l => l !== handler); };
      this.listeners.push(handler);
    });
  }

  private collect(predicate: (line: string) => boolean, onLine?: (line: string) => void, timeoutMs = 30000): Promise<string[]> {
    const lines: string[] = [];
    return new Promise((resolve, reject) => {
      const to = setTimeout(() => { off(); reject(new Error("engine timeout")); }, timeoutMs);
      const handler = (line: string) => {
        lines.push(line);
        onLine?.(line);
        if (predicate(line)) { clearTimeout(to); off(); resolve(lines); }
      };
      const off = () => { this.listeners = this.listeners.filter(l => l !== handler); };
      this.listeners.push(handler);
    });
  }

  async init() {
    if (this.ready) return;
    if (this.initing) return this.initing;
    this.initing = (async () => {
    // Engine script loads from CDN; resend "uci" until it answers (handles slow loads).
    const ok = this.waitFor((l) => l.startsWith("uciok") || l.includes("ENGINE_LOAD_FAILED"), 30000);
    this.send("uci");
    const iv = setInterval(() => this.send("uci"), 1500);
    let first: string;
    try { first = await ok; } finally { clearInterval(iv); }
    if (first.includes("ENGINE_LOAD_FAILED")) throw new Error("Engine failed to load");
    this.send("setoption name Hash value 16");
    this.send("isready");
    await this.waitFor((l) => l.startsWith("readyok"), 10000);
    this.ready = true;
    })();
    try { await this.initing; } finally { this.initing = null; }
  }

  setSkill(level: number) {
    const lvl = Math.max(0, Math.min(20, Math.round(level)));
    this.send(`setoption name Skill Level value ${lvl}`);
  }

  /** Set approximate UCI_Elo (1320-3190 if supported). Falls back to skill. */
  setRating(elo: number) {
    const e = Math.max(400, Math.min(3000, Math.round(elo)));
    // Map Elo 400..3000 to Skill Level 0..20
    this.setSkill(((e - 400) / 2600) * 20);
  }

  async evaluate(fen: string, opts: { depth?: number; movetime?: number; multipv?: number; onInfo?: (info: EvalInfo) => void } = {}): Promise<EvalInfo> {
    await this.init();
    this.send("ucinewgame");
    this.send(`position fen ${fen}`);
    if (opts.multipv) this.send(`setoption name MultiPV value ${opts.multipv}`);
    const goCmd = opts.movetime ? `go movetime ${opts.movetime}` : `go depth ${opts.depth ?? 12}`;
    this.send(goCmd);
    let latest: EvalInfo = { depth: 0, scoreCp: 0, scoreWhiteCp: 0, pv: [] };
    const sideToMove = fen.split(" ")[1] === "b" ? -1 : 1;
    const lines = await this.collect(
      (l) => l.startsWith("bestmove"),
      (line) => {
        if (line.startsWith("info")) {
          const info = parseInfoLine(line, sideToMove);
          if (info) {
            latest = { ...latest, ...info };
            opts.onInfo?.(latest);
          }
        }
      },
      60000,
    );
    const bm = lines[lines.length - 1];
    const mv = bm?.split(" ")[1];
    if (mv && mv !== "(none)") latest.bestMove = mv;
    return latest;
  }

  async bestMove(fen: string, opts: { movetime?: number; depth?: number } = {}): Promise<string | null> {
    await this.init();
    const run = async () => {
      this.send("isready");
      await this.waitFor((l) => l.startsWith("readyok"), 10000);
      this.send(`position fen ${fen}`);
      const goCmd = opts.movetime ? `go movetime ${opts.movetime}` : `go depth ${opts.depth ?? 10}`;
      const limit = (opts.movetime ?? 5000) + 20000;
      const p = this.waitFor((l) => l.startsWith("bestmove"), limit);
      this.send(goCmd);
      const line = await p;
      const mv = line.split(" ")[1];
      return mv && mv !== "(none)" ? mv : null;
    };
    const next = this.busy.catch(() => {}).then(run);
    this.busy = next;
    return next;
  }

  dispose() {
    try { this.worker.terminate(); } catch { /* noop */ }
    this.listeners = [];
    this.ready = false;
  }
}

function parseInfoLine(line: string, sideToMove: 1 | -1): Partial<EvalInfo> | null {
  // info depth N score cp X | score mate Y pv e2e4 ...
  const out: Partial<EvalInfo> = {};
  const depthM = line.match(/\bdepth (\d+)/); if (depthM) out.depth = +depthM[1];
  const cpM = line.match(/\bscore cp (-?\d+)/);
  const mateM = line.match(/\bscore mate (-?\d+)/);
  if (cpM) {
    const cp = +cpM[1];
    out.scoreCp = cp;
    out.scoreWhiteCp = cp * sideToMove;
  }
  if (mateM) {
    const m = +mateM[1];
    out.mate = m;
    out.scoreCp = m > 0 ? 100000 - m : -100000 - m;
    out.scoreWhiteCp = out.scoreCp * sideToMove;
  }
  const npsM = line.match(/\bnps (\d+)/); if (npsM) out.nps = +npsM[1];
  const pvIdx = line.indexOf(" pv ");
  if (pvIdx >= 0) out.pv = line.slice(pvIdx + 4).trim().split(/\s+/);
  if (out.depth == null && out.scoreCp == null && !out.pv) return null;
  return out;
}

let singleton: Engine | null = null;
let initPromise: Promise<Engine> | null = null;

export async function getEngine(): Promise<Engine> {
  if (typeof window === "undefined") throw new Error("Stockfish is client-only");
  if (singleton) { await singleton.init(); return singleton; }
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const e = new Engine();
    await e.init();
    singleton = e;
    return e;
  })();
  return initPromise;
}

export function disposeEngine() {
  singleton?.dispose();
  singleton = null;
  initPromise = null;
}

export type { Engine };
