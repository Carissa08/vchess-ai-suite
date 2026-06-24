import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine } from "recharts";
import type { AnalyzedMove } from "@/lib/chess/pgn";

export function EvalChart({ moves, onSelect, activePly }: { moves: AnalyzedMove[]; onSelect?: (ply: number) => void; activePly?: number }) {
  const data = moves.map((m) => ({
    ply: m.ply,
    label: `${Math.ceil(m.ply / 2)}${m.color === "w" ? "." : "..."}${m.san}`,
    eval: Math.max(-1500, Math.min(1500, m.evalCp)) / 100,
    classification: m.classification,
  }));
  return (
    <div className="w-full h-64 glass p-3">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 12, left: -20, bottom: 0 }}
          onClick={(e) => { if (e?.activeLabel && onSelect) onSelect(Number(e.activeLabel)); }}
        >
          <XAxis dataKey="ply" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
          <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} domain={[-15, 15]} />
          <ReferenceLine y={0} stroke="var(--border)" />
          {activePly !== undefined && <ReferenceLine x={activePly} stroke="var(--cyan)" strokeDasharray="3 3" />}
          <Tooltip
            contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
            formatter={(v: number) => [`${v > 0 ? "+" : ""}${v.toFixed(2)}`, "Eval"]}
            labelFormatter={(p) => {
              const m = data.find((d) => d.ply === p);
              return m ? `${m.label} · ${m.classification}` : `Ply ${p}`;
            }}
          />
          <Line
            type="monotone"
            dataKey="eval"
            stroke="var(--cyan)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: "var(--magenta)" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
