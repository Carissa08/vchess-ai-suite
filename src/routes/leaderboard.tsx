import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { topEntries, type LbCategory } from "@/lib/chess/leaderboard";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Trophy, Flame, Zap, Timer, Hourglass } from "lucide-react";

export const Route = createFileRoute("/leaderboard")({ component: LeaderboardPage });

const CATS: { id: LbCategory; label: string; icon: any; color: string }[] = [
  { id: "puzzle_rush", label: "Puzzle Rush", icon: Flame, color: "var(--magenta)" },
  { id: "puzzle_battle", label: "Puzzle Battle", icon: Flame, color: "var(--violet)" },
  { id: "bullet", label: "Bullet", icon: Zap, color: "var(--cyan)" },
  { id: "blitz", label: "Blitz", icon: Zap, color: "var(--cyan)" },
  { id: "rapid", label: "Rapid", icon: Timer, color: "var(--cyan)" },
  { id: "classical", label: "Classical", icon: Hourglass, color: "var(--cyan)" },
];

function LeaderboardPage() {
  const { lang } = useI18n();
  const [cat, setCat] = useState<LbCategory>("puzzle_rush");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    topEntries(cat, 100).then(setRows).catch(() => setRows([])).finally(() => setLoading(false));
  }, [cat]);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2">
            <Trophy className="size-7 text-[var(--magenta)]" /> Leaderboard
          </h1>
          <p className="text-muted-foreground mt-1">
            {lang === "id"
              ? "Peringkat global Puzzle Rush dan pertandingan vs Bot (Bullet/Blitz/Rapid)."
              : "Global rankings for Puzzle Rush and bot matches (Bullet/Blitz/Rapid)."}
          </p>
        </header>

        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`px-3 py-1.5 rounded-full text-sm border ${
                cat === c.id
                  ? "border-[var(--cyan)] bg-secondary text-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <c.icon className="size-3.5 inline -mt-0.5 mr-1" style={{ color: c.color }} />
              {c.label}
            </button>
          ))}
        </div>

        <div className="glass overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-secondary/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left px-4 py-2 w-12">#</th>
                <th className="text-left px-4 py-2">Player</th>
                <th className="text-right px-4 py-2">Score</th>
                <th className="text-right px-4 py-2">Streak</th>
                <th className="text-right px-4 py-2">Rating</th>
                <th className="text-right px-4 py-2 hidden sm:table-cell">When</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">Loading…</td></tr>
              )}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                  {lang === "id" ? "Belum ada skor. Jadilah yang pertama!" : "No scores yet. Be the first!"}
                </td></tr>
              )}
              {rows.map((r, i) => (
                <tr key={r.id} className={`border-t border-border/40 ${i < 3 ? "bg-secondary/20" : ""}`}>
                  <td className="px-4 py-2 font-mono">
                    {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                  </td>
                  <td className="px-4 py-2 font-medium">{r.username}</td>
                  <td className="px-4 py-2 text-right font-bold text-[var(--cyan)]">{r.score}</td>
                  <td className="px-4 py-2 text-right font-mono">{r.streak}</td>
                  <td className="px-4 py-2 text-right font-mono text-muted-foreground">{r.rating ?? "—"}</td>
                  <td className="px-4 py-2 text-right text-xs text-muted-foreground hidden sm:table-cell">
                    {new Date(r.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
