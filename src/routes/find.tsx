import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import { useState } from "react";
import { Search, Loader2, ExternalLink, UserSearch } from "lucide-react";
import { toast } from "sonner";
import { safeParseAndAnalyze } from "@/lib/chess/pgn";
import { fetchChessComStats, fetchLichessStats } from "@/lib/chess/apis";

export const Route = createFileRoute("/find")({ component: FindPage });

type Candidate = {
  platform: "chesscom" | "lichess";
  username: string;
  rating?: number;
  confidence: number;
  reason: string;
  url: string;
};

function FindPage() {
  const { lang } = useI18n();
  const [name, setName] = useState("");
  const [pgn, setPgn] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Candidate[]>([]);

  async function search() {
    if (!name.trim()) {
      toast.error(lang === "id" ? "Masukkan nama lengkap lawan" : "Enter opponent's full name");
      return;
    }
    setLoading(true);
    setResults([]);
    try {
      // Pull hint names from PGN headers (White/Black)
      const pgnInfo = pgn.trim() ? safeParseAndAnalyze(pgn) : null;
      const pgnNames: string[] = [];
      if (pgnInfo?.headers.White) pgnNames.push(pgnInfo.headers.White);
      if (pgnInfo?.headers.Black) pgnNames.push(pgnInfo.headers.Black);

      // Generate candidate usernames from the full name
      const parts = name.toLowerCase().trim().split(/\s+/);
      const variants = new Set<string>();
      variants.add(parts.join(""));
      variants.add(parts.join("_"));
      variants.add(parts.join("-"));
      variants.add(parts.join("."));
      if (parts.length > 1) {
        variants.add(parts[0] + parts[parts.length - 1]);
        variants.add(parts[0][0] + parts[parts.length - 1]);
        variants.add(parts[parts.length - 1] + parts[0][0]);
      }
      for (const n of pgnNames) {
        const clean = n.toLowerCase().replace(/[^a-z0-9_-]/g, "");
        if (clean) variants.add(clean);
      }

      const cands: Candidate[] = [];
      for (const u of variants) {
        if (!u || u.length < 3 || u.length > 25) continue;
        // try chess.com
        try {
          const s = await fetchChessComStats(u);
          cands.push({
            platform: "chesscom",
            username: s.username,
            rating: s.ratings.blitz || s.ratings.rapid || s.ratings.bullet,
            confidence: pgnNames.some(p => p.toLowerCase().includes(u)) ? 90 : 60,
            reason: pgnNames.length ? `cocok dengan header PGN / matched PGN header` : `varian nama / name variant`,
            url: `https://chess.com/member/${s.username}`,
          });
        } catch { /* skip */ }
        // try lichess
        try {
          const s = await fetchLichessStats(u);
          cands.push({
            platform: "lichess",
            username: s.username,
            rating: s.ratings.blitz || s.ratings.rapid || s.ratings.bullet,
            confidence: pgnNames.some(p => p.toLowerCase().includes(u)) ? 90 : 60,
            reason: pgnNames.length ? `cocok dengan header PGN / matched PGN header` : `varian nama / name variant`,
            url: `https://lichess.org/@/${s.username}`,
          });
        } catch { /* skip */ }
      }
      // dedupe
      const seen = new Set<string>();
      const unique = cands.filter(c => {
        const k = `${c.platform}:${c.username.toLowerCase()}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }).sort((a, b) => b.confidence - a.confidence);
      setResults(unique);
      if (!unique.length) toast.error(lang === "id" ? "Tidak ditemukan kandidat" : "No candidates found");
    } catch (e: any) {
      toast.error(e?.message || "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2">
            <UserSearch className="size-7 text-[var(--cyan)]" /> {lang === "id" ? "Cari Akun Lawan" : "Find Opponent Account"}
          </h1>
          <p className="text-muted-foreground mt-1">
            {lang === "id"
              ? "Masukkan nama lengkap lawan dan (opsional) PGN pertandingan terakhir. Kami cocokkan ke akun Chess.com / Lichess."
              : "Enter the opponent's full name and (optional) a recent PGN. We scan Chess.com / Lichess for matches."}
          </p>
        </header>

        <div className="glass p-5 space-y-3">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
              {lang === "id" ? "Nama Lengkap" : "Full Name"}
            </div>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Magnus Carlsen" className="bg-input/40" />
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">
              PGN ({lang === "id" ? "opsional, meningkatkan akurasi" : "optional, boosts accuracy"})
            </div>
            <Textarea value={pgn} onChange={(e) => setPgn(e.target.value)} rows={6} className="font-mono text-xs bg-input/40" />
          </div>
          <Button onClick={search} disabled={loading} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
            {loading ? <><Loader2 className="size-4 animate-spin" /> {lang === "id" ? "Mencari…" : "Searching…"}</> : <><Search className="size-4" /> {lang === "id" ? "Cari" : "Search"}</>}
          </Button>
        </div>

        {results.length > 0 && (
          <div className="glass divide-y divide-border/40">
            {results.map((c) => (
              <div key={`${c.platform}-${c.username}`} className="flex items-center justify-between px-4 py-3 gap-3">
                <div className="min-w-0">
                  <div className="font-bold truncate flex items-center gap-2">
                    @{c.username}
                    <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-secondary/60 text-muted-foreground">{c.platform}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{c.reason}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {c.rating && <span className="font-mono text-[var(--cyan)]">{c.rating}</span>}
                  <span className="text-xs font-mono">{c.confidence}%</span>
                  <Link to="/stalker" search={{ q: c.username, p: c.platform } as any} className="text-xs text-[var(--cyan)]">Stalk →</Link>
                  <a href={c.url} target="_blank" rel="noreferrer" className="text-muted-foreground"><ExternalLink className="size-4" /></a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
