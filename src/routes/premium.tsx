import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { fetchAdminSettings, usePremium, tierBadge, type Tier } from "@/lib/premium";
import { Check, Crown, Sparkles, Gift } from "lucide-react";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/premium")({ component: PremiumPage });

type Prices = Record<Tier, { monthly: number; yearly: number }>;
type PaidTier = Exclude<Tier, "free">;

const FEATURES: Record<Tier, string[]> = {
  free: ["Main online tanpa batas", "20 puzzle / hari", "20 AI Bot", "1 AI Review / hari", "Stockfish dasar", "Iklan"],
  bronze: ["Semua Free, tanpa iklan", "100 AI Bot", "Puzzle tanpa batas", "10 AI Review / hari", "Stockfish lebih dalam", "Activity Heatmap & Time Tracking", "3 Coach Personalities", "Twin Bot 3 lawan", "H2H 5x/bln", "Import 100 file/bln", "Export PDF"],
  gold: ["Semua Bronze", "300 AI Bot", "AI Review tanpa batas", "Stockfish Deep", "6 Coach Personalities", "Twin Bot ∞", "H2H ∞", "Opening Mapper Full", "Import PGN/FEN ∞", "Priority Queue", "Advanced Dashboard"],
  diamond: ["Semua Gold", "Stockfish max depth", "Elite AI Coach + eksklusif", "AI Video Review", "Psychological Report lengkap", "Opponent Preparation", "Twin Bot Pro", "Cloud ∞", "Laporan mingguan otomatis", "Server prioritas", "Early Access"],
  family: ["Semua Diamond untuk 5 akun", "Family dashboard & leaderboard", "Family tournaments", "Shared cloud", "Kontrol akun anak"],
};

function fmtIDR(n: number) { return "Rp" + n.toLocaleString("id-ID"); }

function PremiumPage() {
  const nav = useNavigate();
  const { tier: currentTier, isPremium } = usePremium();
  const [prices, setPrices] = useState<Prices | null>(null);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");

  useEffect(() => {
    fetchAdminSettings().then(s => setPrices((s.prices as Prices) ?? null));
  }, []);

  const goPay = (tier: PaidTier) => nav({ to: "/payment", search: { tier, cycle } });

  const tiers: Tier[] = ["free", "bronze", "gold", "diamond", "family"];

  return (
    <AppShell>
      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="text-center mb-8">
          <Badge variant="outline" className="mb-3"><Crown className="size-3 mr-1" />Premium</Badge>
          <h1 className="font-display text-4xl md:text-5xl font-bold">Upgrade <span className="text-gradient">VchessAI</span></h1>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">Pilih paket yang cocok. Bayar sekali, aktif penuh. Atau pakai Redeem Code.</p>

          <div className="mt-6 inline-flex rounded-full border border-border bg-secondary/40 p-1 text-sm">
            {(["monthly","yearly"] as const).map(c => (
              <button key={c} onClick={() => setCycle(c)}
                className={`px-4 py-1.5 rounded-full transition ${cycle === c ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {c === "monthly" ? "Bulanan" : "Tahunan (hemat ~25%)"}
              </button>
            ))}
          </div>

          <div className="mt-4 flex justify-center gap-2 text-xs">
            <Link to="/redeem" className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/40 px-3 py-1.5 hover:bg-secondary/60">
              <Gift className="size-3.5" /> Punya kode? Redeem
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
          {tiers.map(t => {
            const b = tierBadge(t);
            const p = prices?.[t];
            const price = t === "free" ? 0 : (p ? p[cycle] : 0);
            const isCurrent = currentTier === t;
            const highlight = t === "gold";
            return (
              <Card key={t} className={`p-5 flex flex-col gap-3 relative ${highlight ? "border-primary/60 shadow-[0_0_30px_-10px_var(--violet)]" : ""}`}>
                {highlight && <div className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-widest bg-primary text-primary-foreground px-2 py-0.5 rounded-full">Recommended</div>}
                <div className="flex items-center justify-between">
                  <div className={`text-2xl ${b.color}`}>{b.icon}</div>
                  {isCurrent && <Badge variant="secondary" className="text-[10px]">Aktif</Badge>}
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold capitalize">{b.label}</h3>
                  <div className="mt-1 text-2xl font-mono">{t === "free" ? "Rp0" : fmtIDR(price)}<span className="text-xs text-muted-foreground">/{cycle === "monthly" ? "bln" : "thn"}</span></div>
                </div>
                <ul className="text-xs space-y-1.5 flex-1">
                  {FEATURES[t].map(f => (
                    <li key={f} className="flex items-start gap-1.5"><Check className="size-3.5 mt-0.5 text-[var(--cyan)] shrink-0" /><span>{f}</span></li>
                  ))}
                </ul>
                {t === "free" ? (
                  <Button variant="outline" disabled className="w-full">Default</Button>
                ) : isCurrent && isPremium ? (
                  <Button variant="secondary" className="w-full" disabled><Sparkles className="size-4" /> Aktif</Button>
                ) : (
                  <Button onClick={() => goPay(t as PaidTier)} className="w-full">Upgrade {b.label}</Button>
                )}
              </Card>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
