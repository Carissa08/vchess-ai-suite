// Stockfish worker - loads single-threaded Stockfish engine from CDN.
// This avoids the need for COOP/COEP cross-origin isolation headers.
// For full Stockfish 18 NNUE multi-thread, the host must serve cross-origin
// isolation headers and load lila-stockfish-web.
try {
  importScripts("https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js");
} catch (e) {
  self.postMessage("info string ENGINE_LOAD_FAILED " + (e && e.message));
}

let engine = null;
try {
  // STOCKFISH global is exposed by the imported script
  // eslint-disable-next-line no-undef
  engine = typeof STOCKFISH === "function" ? STOCKFISH() : null;
} catch (e) {
  self.postMessage("info string ENGINE_INIT_FAILED " + (e && e.message));
}

if (engine) {
  engine.onmessage = (line) => self.postMessage(typeof line === "string" ? line : (line && line.data) || "");
  self.onmessage = (e) => {
    try { engine.postMessage(e.data); } catch (_) { /* ignore */ }
  };
  self.postMessage("info string ENGINE_READY");
} else {
  self.onmessage = () => self.postMessage("info string ENGINE_UNAVAILABLE");
}
