import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { usePremium, tierBadge, type Tier } from "@/lib/premium";
import { Lock, Loader2, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";

const RANK: Record<Tier, number> = { free: 0, bronze: 1, gold: 2, family: 2, diamond: 3 };

export function TierGuard({
  min, children, featureName,
}: { min: Tier; children: React.ReactNode; featureName?: string }) {
  const { user, loading: authLoading } = useAuth();
  const { tier, loading: premLoading, isAdmin } = usePremium();

  if (authLoading || premLoading) {
    return <div className="p-12 text-center text-muted-foreground"><Loader2 className="size-5 inline animate-spin" /> Memuat…</div>;
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-md p-12 text-center space-y-3">
        <Lock className="size-10 mx-auto text-muted-foreground" />
        <h2 className="font-display text-2xl font-bold">Masuk dulu</h2>
        <p className="text-sm text-muted-foreground">Halaman ini butuh akun untuk mengakses.</p>
        <Button asChild><Link to="/auth">Masuk / Daftar</Link></Button>
      </div>
    );
  }
  if (!isAdmin && RANK[tier] < RANK[min]) {
    const need = tierBadge(min);
    return (
      <div className="mx-auto max-w-lg p-12 text-center space-y-4">
        <Crown className="size-12 mx-auto text-[var(--cyan)]" />
        <h2 className="font-display text-2xl font-bold">Fitur {featureName ?? "Premium"}</h2>
        <p className="text-sm text-muted-foreground">
          Butuh paket <span className="font-bold">{need.icon} {need.label}</span> atau lebih tinggi untuk mengakses{featureName ? ` ${featureName}` : ""}.
          Tier kamu sekarang: <span className="font-mono">{tierBadge(tier).icon} {tierBadge(tier).label}</span>.
        </p>
        <div className="flex justify-center gap-2">
          <Button asChild><Link to="/premium">Lihat Paket</Link></Button>
          <Button variant="outline" asChild><Link to="/redeem">Punya Kode?</Link></Button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
