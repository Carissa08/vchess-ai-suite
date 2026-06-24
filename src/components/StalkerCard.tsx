import { forwardRef } from "react";
import type { StalkerInsights } from "@/lib/chess/stalker";

type Props = {
  username: string;
  displayName?: string;
  bio?: string;
  coachPersonality?: string;
  insights?: StalkerInsights | null;
  chesscom?: string;
  lichess?: string;
};

export const StalkerCard = forwardRef<HTMLDivElement, Props>(function StalkerCard(
  { username, displayName, bio, coachPersonality, insights, chesscom, lichess }, ref
) {
  return (
    <div
      ref={ref}
      className="relative w-[640px] max-w-full aspect-[16/10] rounded-3xl overflow-hidden p-8 text-foreground"
      style={{
        background:
          "radial-gradient(at 80% 0%, color-mix(in oklab, var(--magenta) 35%, transparent), transparent 55%), radial-gradient(at 0% 100%, color-mix(in oklab, var(--cyan) 35%, transparent), transparent 55%), linear-gradient(160deg, oklch(0.14 0.04 265), oklch(0.1 0.03 270))",
      }}
    >
      <div className="absolute inset-0 grid-lines opacity-30" />
      <div className="relative z-10 h-full flex flex-col justify-between">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.3em] text-[var(--cyan)] font-mono">VchessAI · Profile</div>
            <div className="mt-2 text-3xl font-bold">{displayName || username}</div>
            <div className="text-sm text-muted-foreground font-mono">vchess.ai/u/{username}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Stalker Score</div>
            <div className="text-5xl font-black text-gradient leading-none">{insights?.score ?? "—"}</div>
            <div className="text-[10px] text-muted-foreground font-mono mt-0.5">/100</div>
          </div>
        </div>

        {bio && <p className="text-sm text-muted-foreground max-w-md line-clamp-2">{bio}</p>}

        <div className="grid grid-cols-4 gap-3">
          <Stat label="Games" value={insights?.totalGames ?? 0} />
          <Stat label="Win %" value={insights ? `${Math.round(insights.winRate * 100)}%` : "—"} />
          <Stat label="Tilt" value={insights ? `${insights.tilt}` : "—"} accent={(insights?.tilt ?? 0) > 50 ? "magenta" : "cyan"} />
          <Stat label="Consistency" value={insights ? `${insights.consistency}` : "—"} />
        </div>

        <div className="flex items-end justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(insights?.topOpenings ?? []).slice(0, 3).map((o) => (
              <span key={o.name} className="text-[10px] px-2 py-1 rounded-full border border-border bg-secondary/40 font-mono">
                {o.name} · {Math.round(o.winRate * 100)}%
              </span>
            ))}
          </div>
          <div className="text-right text-[10px] text-muted-foreground font-mono space-y-0.5">
            {chesscom && <div>♟ chess.com/{chesscom}</div>}
            {lichess && <div>♞ lichess.org/@{lichess}</div>}
            {coachPersonality && <div className="text-[var(--cyan)]">coach: {coachPersonality}</div>}
          </div>
        </div>
      </div>
    </div>
  );
});

function Stat({ label, value, accent = "cyan" }: { label: string; value: string | number; accent?: "cyan" | "magenta" }) {
  return (
    <div className="glass p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-2xl font-bold ${accent === "magenta" ? "text-[var(--magenta)]" : "text-[var(--cyan)]"}`}>{value}</div>
    </div>
  );
}
