import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export type Tier = "free" | "bronze" | "gold" | "diamond" | "family";
export type AppRole = "user" | "admin" | "developer";

export type PremiumState = {
  tier: Tier;
  expiresAt: string | null;
  isPremium: boolean;
  roles: AppRole[];
  isAdmin: boolean;
  isDeveloper: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
};

export function tierBadge(tier: Tier) {
  switch (tier) {
    case "diamond": return { icon: "💎", label: "Diamond", color: "text-cyan-300" };
    case "gold": return { icon: "🥇", label: "Gold", color: "text-amber-300" };
    case "bronze": return { icon: "🥉", label: "Bronze", color: "text-orange-300" };
    case "family": return { icon: "👨‍👩‍👧", label: "Family", color: "text-pink-300" };
    default: return { icon: "🆓", label: "Free", color: "text-muted-foreground" };
  }
}

export function usePremium(): PremiumState {
  const { user } = useAuth();
  const [tier, setTier] = useState<Tier>("free");
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setTier("free"); setRoles([]); setLoading(false); return; }
    setLoading(true);
    const [{ data: sub }, { data: rs }] = await Promise.all([
      supabase.from("premium_subscriptions").select("tier,expires_at").eq("user_id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    const expired = sub?.expires_at && new Date(sub.expires_at).getTime() < Date.now();
    setTier((expired ? "free" : (sub?.tier as Tier)) ?? "free");
    setExpiresAt(sub?.expires_at ?? null);
    setRoles(((rs as { role: AppRole }[] | null) ?? []).map(r => r.role));
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const isAdmin = roles.includes("admin");
  return {
    tier, expiresAt,
    isPremium: tier !== "free",
    roles, isAdmin, isDeveloper: roles.includes("developer"),
    loading, refresh: load,
  };
}

export async function fetchAdminSettings(): Promise<Record<string, unknown>> {
  const { data } = await supabase.from("admin_settings").select("key,value");
  const out: Record<string, unknown> = {};
  (data ?? []).forEach((r: { key: string; value: unknown }) => { out[r.key] = r.value; });
  return out;
}
