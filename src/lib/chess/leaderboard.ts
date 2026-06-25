import { supabase } from "@/integrations/supabase/client";

export type LbCategory = "puzzle_rush" | "puzzle_battle" | "bullet" | "blitz" | "rapid" | "classical";

export async function submitLeaderboard(opts: {
  userId: string;
  username: string;
  category: LbCategory;
  score: number;
  streak?: number;
  rating?: number;
  meta?: Record<string, unknown>;
}): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from("leaderboard_entries").insert({
    user_id: opts.userId,
    username: opts.username,
    category: opts.category,
    score: opts.score,
    streak: opts.streak ?? 0,
    rating: opts.rating ?? null,
    meta: (opts.meta || {}) as any,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function topEntries(category: LbCategory, limit = 50) {
  const { data, error } = await supabase
    .from("leaderboard_entries")
    .select("*")
    .eq("category", category)
    .order("score", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}
