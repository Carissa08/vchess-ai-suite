import { Link } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { Infinity as InfinityIcon, AlertTriangle, Crown } from "lucide-react";
import type { UsageState } from "@/lib/feature-limits";

export function UsageBadge({ usage, feature }: { usage: UsageState; feature: string }) {
  const { lang } = useI18n();
  if (usage.loading) return null;
  if (usage.unlimited) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest font-mono px-2 py-0.5 rounded-full bg-secondary/50 text-[var(--cyan)]">
        <InfinityIcon className="size-3" /> {lang==="id"?"Tanpa batas":"Unlimited"}
      </span>
    );
  }
  if (usage.blocked) {
    return (
      <Link to="/premium" className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest font-mono px-2 py-0.5 rounded-full bg-[var(--magenta)]/15 text-[var(--magenta)] hover:bg-[var(--magenta)]/25">
        <Crown className="size-3" /> {lang==="id"?`Kuota ${feature} habis · Upgrade`:`${feature} quota used · Upgrade`}
      </Link>
    );
  }
  const low = usage.remaining !== null && usage.remaining <= 1;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] uppercase tracking-widest font-mono px-2 py-0.5 rounded-full ${low ? "bg-amber-500/15 text-amber-300" : "bg-secondary/50 text-muted-foreground"}`}>
      {low && <AlertTriangle className="size-3" />}
      {lang==="id"
        ? `Sisa ${usage.remaining}× dari ${usage.limit} selamanya`
        : `${usage.remaining}/${usage.limit} free uses left forever`}
    </span>
  );
}
