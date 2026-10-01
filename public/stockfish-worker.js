// Stockfish worker (single-thread, no COOP/COEP needed).
// stockfish.js wires itself to self.onmessage/postMessage when loaded inside a worker.
// If it instead exposes a STOCKFISH() factory, we bridge it manually.
try {
  importScripts("https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js");
  // eslint-disable-next-line no-undef
  if (typeof STOCKFISH === "function") {
    // eslint-disable-next-line no-undef
    var engine = STOCKFISH();
    engine.onmessage = function (line) {
      self.postMessage(typeof line === "string" ? line : (line && line.data) || "");
    };
    self.onmessage = function (e) { engine.postMessage(e.data); };
  }
} catch (e) {
  self.postMessage("info string ENGINE_LOAD_FAILED " + (e && e.message));
}
