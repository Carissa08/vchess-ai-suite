import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { useFeatureUsage } from "@/lib/feature-limits";
import { UsageBadge } from "@/components/UsageBadge";
import { supabase } from "@/integrations/supabase/client";
import { Bot, Users, Loader2, Clock, Trophy, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/match")({ component: MatchPage });

const LEVELS = [
  { id: "new", label_id: "Baru Belajar", label_en: "New to Chess", elo: 400, desc_id: "Baru tahu aturan dasar.", desc_en: "Just learning the rules." },
  { id: "beginner", label_id: "Pemula", label_en: "Beginner", elo: 800, desc_id: "Tahu skakmat sederhana.", desc_en: "Knows basic checkmates." },
  { id: "intermediate", label_id: "Menengah", label_en: "Intermediate", elo: 1200, desc_id: "Paham pin & fork.", desc_en: "Knows pins & forks." },
  { id: "advanced", label_id: "Mahir", label_en: "Advanced", elo: 1600, desc_id: "Punya repertoire matang.", desc_en: "Solid opening repertoire." },
] as const;

const TIME_MODES = [
  { id: "bullet", label: "Bullet 1+0" },
  { id: "blitz", label: "Blitz 3+0" },
  { id: "rapid", label: "Rapid 10+0" },
] as const;

function MatchPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const usage = useFeatureUsage("matchmaking");
  const [mode, setMode] = useState<"bot" | "human">("bot");
  const [level, setLevel] = useState<typeof LEVELS[number]>(LEVELS[2]);
  const [tmode, setTmode] = useState<typeof TIME_MODES[number]>(TIME_MODES[1]);
  const [queueCount, setQueueCount] = useState(0);
  const [inQueue, setInQueue] = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (mode !== "human") return;
    let active = true;
    const load = () => supabase.from("matchmaking_queue").select("id", { count: "exact", head: true })
      .gte("expires_at", new Date().toISOString())
      .then(({ count }) => { if (active) setQueueCount(count ?? 0); });
    load();
    const ch = supabase.channel("mm-queue")
      .on("postgres_changes", { event: "*", schema: "public", table: "matchmaking_queue" }, load)
      .subscribe();
    const iv = setInterval(load, 5000);
    return () => { active = false; clearInterval(iv); supabase.removeChannel(ch); };
  }, [mode]);

  async function startBot() {
    if (!usage.unlimited) {
      const r = await usage.consume();
      if (!r.ok) { toast.error(lang==="id"?"Kuota habis. Upgrade ke premium untuk tanpa batas.":"Quota used. Upgrade for unlimited."); return; }
    }
    nav({ to: "/play", search: { rating: level.elo, mode: tmode.id } as any });
  }

  async function joinQueue() {
    if (!user) { toast.error(lang==="id"?"Masuk dulu":"Sign in first"); return; }
    if (!usage.unlimited) {
      const r = await usage.consume();
      if (!r.ok) { toast.error(lang==="id"?"Kuota habis":"Quota used"); return; }
    }
    setSearching(true);
    const { data: prof } = await supabase.from("profiles").select("username").eq("user_id", user.id).maybeSingle();
    const username = prof?.username || user.email?.split("@")[0] || "player";
    const { error } = await supabase.from("matchmaking_queue").upsert({
      user_id: user.id, username, rating_target: level.elo, time_mode: tmode.id,
      expires_at: new Date(Date.now() + 120_000).toISOString(),
    }, { onConflict: "user_id" });
    if (error) { setSearching(false); toast.error(error.message); return; }
    setInQueue(true);
    // Poll for match
    const tryMatch = async () => {
      const { data } = await supabase.from("matchmaking_queue")
        .select("*").neq("user_id", user.id).eq("time_mode", tmode.id)
        .gte("rating_target", level.elo - 200).lte("rating_target", level.elo + 200)
        .gte("expires_at", new Date().toISOString())
        .limit(1);
      if (data && data[0]) {
        toast.success(lang==="id"?`Lawan ditemukan: @${data[0].username}`:`Match found: @${data[0].username}`);
        await leaveQueue();
        nav({ to: "/play", search: { rating: level.elo, mode: tmode.id, opponent: data[0].username } as any });
      }
    };
    const iv = setInterval(tryMatch, 3000);
    setTimeout(() => { clearInterval(iv); if (inQueue) { leaveQueue(); toast.info(lang==="id"?"Antrian kedaluwarsa. Coba bot.":"Queue expired. Try a bot."); } }, 120_000);
  }

  async function leaveQueue() {
    if (!user) return;
    await supabase.from("matchmaking_queue").delete().eq("user_id", user.id);
    setInQueue(false); setSearching(false);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Trophy className="size-7 text-[var(--cyan)]" /> {lang==="id"?"Tanding Berbasis Rating":"Rated Match"}</h1>
            <p className="text-muted-foreground mt-1">{lang==="id"?"Pilih level — Bot adaptif siap selalu, antrian manusia jika ada yang online.":"Pick a level — bots ready always, human queue when others are online."}</p>
          </div>
          <UsageBadge usage={usage} feature="Match" />
        </header>

        <div className="flex gap-2">
          {(["bot","human"] as const).map(m => (
            <button key={m} onClick={() => setMode(m)}
              className={`flex-1 glass p-4 text-left ${mode===m?"ring-1 ring-[var(--cyan)]":""}`}>
              {m === "bot" ? <Bot className="size-5 text-[var(--cyan)]" /> : <Users className="size-5 text-[var(--magenta)]" />}
              <div className="font-bold mt-1">{m === "bot" ? (lang==="id"?"Lawan Bot":"vs Bot") : (lang==="id"?"Lawan Pemain Lain":"vs Other Player")}</div>
              <div className="text-xs text-muted-foreground">{m === "bot" ? (lang==="id"?"Langsung main, rating disesuaikan":"Instant play, adaptive rating") : (lang==="id"?`Antrian: ${queueCount} pemain`:`Queue: ${queueCount} online`)}</div>
            </button>
          ))}
        </div>

        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{lang==="id"?"Level Rating":"Rating Level"}</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {LEVELS.map(l => (
              <button key={l.id} onClick={() => setLevel(l)}
                className={`glass p-3 text-left ${level.id===l.id?"ring-1 ring-[var(--cyan)]":""}`}>
                <div className="font-mono text-[10px] uppercase text-[var(--cyan)]">Elo {l.elo}</div>
                <div className="font-bold">{lang==="id"?l.label_id:l.label_en}</div>
                <div className="text-xs text-muted-foreground">{lang==="id"?l.desc_id:l.desc_en}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1"><Clock className="size-3" /> {lang==="id"?"Kontrol Waktu":"Time Control"}</div>
          <div className="flex gap-2">
            {TIME_MODES.map(m => (
              <button key={m.id} onClick={() => setTmode(m)}
                className={`flex-1 glass p-3 ${tmode.id===m.id?"ring-1 ring-[var(--cyan)]":""}`}>{m.label}</button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          {mode === "bot" ? (
            <Button onClick={startBot} disabled={usage.blocked} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
              {lang==="id"?`Mulai vs Bot Elo ${level.elo}`:`Start vs Bot Elo ${level.elo}`}
            </Button>
          ) : inQueue ? (
            <Button variant="outline" onClick={leaveQueue}><X className="size-4" /> {lang==="id"?"Keluar antrian":"Leave queue"}</Button>
          ) : (
            <Button onClick={joinQueue} disabled={searching || usage.blocked}>
              {searching ? <Loader2 className="size-4 animate-spin" /> : <Users className="size-4" />}
              {lang==="id"?"Cari lawan manusia":"Find human"}
            </Button>
          )}
          <Button variant="ghost" asChild><Link to="/play">{lang==="id"?"Mode bebas":"Free play"}</Link></Button>
        </div>

        {inQueue && (
          <div className="glass p-4 text-sm text-center text-muted-foreground">
            <Loader2 className="size-4 animate-spin inline mr-1" />
            {lang==="id"?`Mencari pemain Elo ${level.elo}±200 di ${tmode.label}… (${queueCount} di antrian)`:`Searching Elo ${level.elo}±200 in ${tmode.label}… (${queueCount} queued)`}
          </div>
        )}
      </div>
    </AppShell>
  );
}
