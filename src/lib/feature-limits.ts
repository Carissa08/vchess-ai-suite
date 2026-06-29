import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { usePremium, type Tier } from "@/lib/premium";

export type FeatureKey =
  | "analyze" | "h2h" | "stalker" | "coach" | "twin" | "puzzles"
  | "matchmaking" | "study" | "fide_import" | "social_post" | "dm";

/** Lifetime free quota per feature. null = unlimited. Premium = unlimited unless overridden. */
export const FREE_LIMITS: Record<FeatureKey, number | null> = {
  analyze: 5,
  h2h: 5,
  stalker: 3,
  coach: 10,
  twin: 2,
  puzzles: null,        // free unlimited
  matchmaking: 10,
  study: 3,
  fide_import: 3,
  social_post: 5,
  dm: 20,
};

export function tierAllowsUnlimited(tier: Tier): boolean {
  return tier !== "free";
}

export type UsageState = {
  used: number;
  limit: number | null;
  remaining: number | null;
  unlimited: boolean;
  blocked: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  consume: () => Promise<{ ok: boolean; remaining: number | null; reason?: string }>;
};

export function useFeatureUsage(feature: FeatureKey): UsageState {
  const { user } = useAuth();
  const { tier, isAdmin } = usePremium();
  const [used, setUsed] = useState(0);
  const [loading, setLoading] = useState(true);

  const limit = FREE_LIMITS[feature];
  const unlimited = isAdmin || tierAllowsUnlimited(tier) || limit === null;

  const load = useCallback(async () => {
    if (!user) { setUsed(0); setLoading(false); return; }
    setLoading(true);
    const { data } = await supabase.from("feature_usage")
      .select("used_count").eq("user_id", user.id).eq("feature", feature).maybeSingle();
    setUsed(data?.used_count ?? 0);
    setLoading(false);
  }, [user, feature]);

  useEffect(() => { load(); }, [load]);

  const consume = useCallback(async () => {
    if (unlimited) return { ok: true, remaining: null };
    if (!user) return { ok: false, remaining: 0, reason: "auth" };
    if (limit !== null && used >= limit) return { ok: false, remaining: 0, reason: "quota" };
    const next = used + 1;
    setUsed(next);
    const { error } = await supabase.from("feature_usage")
      .upsert({ user_id: user.id, feature, used_count: next, last_used_at: new Date().toISOString() },
        { onConflict: "user_id,feature" });
    if (error) { setUsed(used); return { ok: false, remaining: limit! - used, reason: error.message }; }
    return { ok: true, remaining: limit! - next };
  }, [user, feature, used, limit, unlimited]);

  return {
    used,
    limit,
    remaining: unlimited ? null : (limit === null ? null : Math.max(0, limit - used)),
    unlimited,
    blocked: !unlimited && limit !== null && used >= limit,
    loading,
    refresh: load,
    consume,
  };
}
