import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { StalkerCard } from "@/components/StalkerCard";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { toPng } from "html-to-image";
import { Download, Loader2, Copy, ExternalLink, Camera, Trash2, Trophy, BookOpenCheck, Crown, Gift, ShieldCheck } from "lucide-react";
import { usePremium, tierBadge } from "@/lib/premium";

export const Route = createFileRoute("/profile")({ component: ProfilePage });

function ProfilePage() {
  const { t, lang } = useI18n();
  const { user, loading } = useAuth();
  const { tier, expiresAt, isAdmin } = usePremium();
  const nav = useNavigate();
  const [profile, setProfile] = useState<any>(null);
  const [savedGames, setSavedGames] = useState<any[]>([]);
  const [coachMessages, setCoachMessages] = useState<any[]>([]);
  const [imports, setImports] = useState<any[]>([]);
  const [leaderboardBest, setLeaderboardBest] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !user) nav({ to: "/auth" });
  }, [loading, user, nav]);

  async function refresh() {
    if (!user) return;
    const [{ data: p }, { data: g }, { data: m }, { data: imp }, { data: lb }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase.from("saved_games").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
      supabase.from("coach_messages").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
      supabase.from("account_imports").select("*").eq("user_id", user.id),
      supabase.from("leaderboard_entries").select("category, score, streak, created_at").eq("user_id", user.id).order("score", { ascending: false }).limit(20),
    ]);
    setProfile(p);
    setSavedGames(g || []);
    setCoachMessages(m || []);
    setImports(imp || []);
    setLeaderboardBest(lb || []);
  }

  useEffect(() => { refresh(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user]);

  async function saveProfile() {
    if (!user || !profile) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update({
      display_name: profile.display_name, bio: profile.bio, coach_personality: profile.coach_personality,
    }).eq("user_id", user.id);
    setSaving(false);
    if (error) toast.error(error.message); else toast.success(lang === "id" ? "Tersimpan" : "Saved");
  }

  async function onAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 4 * 1024 * 1024) { toast.error(lang === "id" ? "Maksimal 4 MB" : "Max 4 MB"); return; }
    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, cacheControl: "3600" });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      const url = pub.publicUrl;
      const { error: updErr } = await supabase.from("profiles").update({ avatar_url: url }).eq("user_id", user.id);
      if (updErr) throw updErr;
      setProfile({ ...profile, avatar_url: url });
      toast.success(lang === "id" ? "Foto profil diperbarui" : "Avatar updated");
    } catch (err: any) {
      toast.error(err?.message || "Upload failed");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  async function deleteSaved(id: string) {
    const { error } = await supabase.from("saved_games").delete().eq("id", id);
    if (error) toast.error(error.message); else { setSavedGames(savedGames.filter(g => g.id !== id)); toast.success(lang === "id" ? "Dihapus" : "Deleted"); }
  }

  async function downloadCard() {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, backgroundColor: "#0a0a18" });
      const a = document.createElement("a");
      a.download = `${profile?.username || "vchess"}-card.png`; a.href = dataUrl; a.click();
    } catch (e: any) { toast.error(e?.message || "Download failed"); }
  }

  function copyLink() {
    if (!profile?.username) return;
    const url = `${window.location.origin}/u/${profile.username}`;
    navigator.clipboard.writeText(url);
    toast.success(lang === "id" ? "Tautan disalin" : "Link copied");
  }

  if (loading || !user) return <AppShell><div className="p-10 text-center text-muted-foreground">{t("loading")}</div></AppShell>;
  if (!profile) return <AppShell><div className="p-10 text-center text-muted-foreground">{t("loading")}</div></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-6">
        <header className="flex items-center gap-4 flex-wrap">
          <div className="relative group">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-secondary ring-2 ring-[var(--cyan)]/40 grid place-items-center">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-muted-foreground">{(profile.display_name || profile.username || "?").slice(0, 1).toUpperCase()}</span>
              )}
            </div>
            <button
              onClick={() => avatarInputRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-background border border-border grid place-items-center hover:bg-secondary"
              title={lang === "id" ? "Ganti foto" : "Change photo"}
            >
              {uploadingAvatar ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            </button>
            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={onAvatarChange} />
          </div>
          <div className="flex-1">
            <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">@{profile.username}</div>
            <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2 flex-wrap">
              {profile.display_name || profile.username}
              <span className={`inline-flex items-center gap-1 text-sm px-2 py-0.5 rounded-full border border-border bg-secondary/40 ${tierBadge(tier).color}`}
                title={`Premium ${tierBadge(tier).label}${expiresAt ? " · sampai " + new Date(expiresAt).toLocaleDateString() : " · permanen"}`}>
                <span>{tierBadge(tier).icon}</span><span className="font-mono uppercase text-xs">{tierBadge(tier).label}</span>
              </span>
              {isAdmin && <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/40"><ShieldCheck className="size-3" /> ADMIN</span>}
            </h1>
            <div className="mt-2 flex gap-2 text-xs">
              <Link to="/premium" className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/40 px-3 py-1 hover:bg-secondary/60"><Crown className="size-3" /> Upgrade</Link>
              <Link to="/redeem" className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/40 px-3 py-1 hover:bg-secondary/60"><Gift className="size-3" /> Redeem</Link>
              {isAdmin && <Link to="/admin" className="inline-flex items-center gap-1 rounded-full border border-primary/60 bg-primary/10 px-3 py-1 text-primary"><ShieldCheck className="size-3" /> Admin</Link>}
            </div>
          </div>
          <Link to="/u/$username" params={{ username: profile.username }} className="text-sm text-[var(--cyan)] inline-flex items-center gap-1">
            <ExternalLink className="size-4" /> /u/{profile.username}
          </Link>
        </header>

        <div className="grid lg:grid-cols-[1fr_1.2fr] gap-6">
          <div className="space-y-4">
            <section className="glass p-5 space-y-3">
              <h2 className="font-bold">{lang === "id" ? "Profil" : "Profile"}</h2>
              <div>
                <label className="text-xs uppercase tracking-widest text-muted-foreground">{lang === "id" ? "Nama Tampilan" : "Display name"}</label>
                <Input value={profile.display_name || ""} onChange={(e) => setProfile({ ...profile, display_name: e.target.value })} className="bg-input/40" />
              </div>
              <div>
                <label className="text-xs uppercase tracking-widest text-muted-foreground">Bio</label>
                <Textarea rows={3} value={profile.bio || ""} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} className="bg-input/40" />
              </div>
              <div>
                <label className="text-xs uppercase tracking-widest text-muted-foreground">{t("prof_coach_pref")}</label>
                <select
                  value={profile.coach_personality || "calm_grandmaster"}
                  onChange={(e) => setProfile({ ...profile, coach_personality: e.target.value })}
                  className="w-full mt-1 bg-input/40 border border-border rounded-md px-3 py-2 text-sm"
                >
                  <option value="aggressive">⚔️ Aggressive</option>
                  <option value="calm_grandmaster">🧠 Calm Grandmaster</option>
                  <option value="tactical_monster">🔥 Tactical Monster</option>
                  <option value="positional_expert">🏛️ Positional Expert</option>
                  <option value="friendly_beginner">🌱 Friendly Beginner</option>
                  <option value="elite_professional">👑 Elite Professional</option>
                </select>
              </div>
              <Button onClick={saveProfile} disabled={saving} className="gap-1.5">
                {saving && <Loader2 className="size-4 animate-spin" />} {lang === "id" ? "Simpan" : "Save"}
              </Button>
            </section>

            <section className="glass p-5 space-y-2">
              <h2 className="font-bold">{lang === "id" ? "Akun Tersambung" : "Connected Accounts"}</h2>
              {imports.length === 0 && <div className="text-sm text-muted-foreground">{t("empty")} <Link to="/import" className="text-[var(--cyan)]">{t("nav_import")} →</Link></div>}
              {imports.map(i => (
                <div key={i.id} className="flex items-center justify-between text-sm font-mono px-3 py-2 rounded bg-secondary/30">
                  <span><span className="text-muted-foreground">{i.platform}:</span> @{i.external_username}</span>
                  <span className="text-xs text-muted-foreground">{i.last_synced_at ? new Date(i.last_synced_at).toLocaleDateString() : "—"}</span>
                </div>
              ))}
            </section>

            <section className="glass p-5">
              <h2 className="font-bold mb-2 flex items-center gap-2"><Trophy className="size-4 text-[var(--magenta)]" /> {lang === "id" ? "Skor Leaderboard Anda" : "Your Leaderboard Scores"}</h2>
              {leaderboardBest.length === 0 ? (
                <div className="text-sm text-muted-foreground">{lang === "id" ? "Mainkan Puzzle Rush atau vs Bot untuk dapat skor." : "Play Puzzle Rush or vs Bot to earn scores."}</div>
              ) : (
                <div className="space-y-1 text-xs font-mono">
                  {leaderboardBest.slice(0, 8).map((e, i) => (
                    <div key={i} className="flex justify-between px-3 py-1.5 rounded bg-secondary/30">
                      <span className="text-muted-foreground">{e.category}</span>
                      <span><span className="text-[var(--cyan)] font-bold">{e.score}</span> · {lang === "id" ? "streak" : "streak"} {e.streak}</span>
                    </div>
                  ))}
                </div>
              )}
              <Link to="/leaderboard" className="text-xs text-[var(--cyan)] hover:underline mt-2 inline-block">{lang === "id" ? "Lihat Leaderboard →" : "View Leaderboard →"}</Link>
            </section>
          </div>

          <div className="space-y-4">
            <section className="glass p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">{t("prof_share")}</h2>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={copyLink}><Copy className="size-4" /> {t("prof_copylink")}</Button>
                  <Button size="sm" onClick={downloadCard} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)] text-background border-0">
                    <Download className="size-4" /> {t("prof_download")}
                  </Button>
                </div>
              </div>
              <div className="overflow-auto -mx-2 px-2">
                <StalkerCard
                  ref={cardRef}
                  username={profile.username}
                  displayName={profile.display_name}
                  bio={profile.bio}
                  coachPersonality={profile.coach_personality}
                  insights={profile.stalker_data?.score ? profile.stalker_data : null}
                  chesscom={profile.chesscom_username}
                  lichess={profile.lichess_username}
                />
              </div>
            </section>

            <section className="glass p-5">
              <h2 className="font-bold mb-2 flex items-center gap-2"><BookOpenCheck className="size-4 text-[var(--cyan)]" />
                {t("prof_saved")} <span className="text-muted-foreground text-sm font-normal">({savedGames.length})</span>
              </h2>
              {savedGames.length === 0 && <div className="text-sm text-muted-foreground">{t("empty")}</div>}
              <div className="space-y-1 max-h-80 overflow-auto">
                {savedGames.map(g => (
                  <div key={g.id} className="flex items-center justify-between gap-2 text-xs font-mono px-3 py-2 rounded bg-secondary/30 hover:bg-secondary/50 group">
                    <Link to="/analyze" search={{ id: g.id } as any} className="flex-1 truncate">
                      <span className="font-bold">{g.white}</span> <span className="text-muted-foreground">vs</span> <span className="font-bold">{g.black}</span>
                      <span className="text-muted-foreground"> · {g.result} · {g.source || "—"} · {new Date(g.created_at).toLocaleDateString()}</span>
                    </Link>
                    <button onClick={() => deleteSaved(g.id)} className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-[var(--danger)]">
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="glass p-5">
              <h2 className="font-bold mb-2">{t("prof_history")} <span className="text-muted-foreground text-sm font-normal">({coachMessages.length})</span></h2>
              {coachMessages.length === 0 && <div className="text-sm text-muted-foreground">{t("empty")}</div>}
              <div className="space-y-1 max-h-48 overflow-auto text-xs">
                {coachMessages.slice(0, 10).map(m => (
                  <div key={m.id} className="px-3 py-1.5 rounded bg-secondary/30">
                    <span className="text-muted-foreground font-mono">{m.role}:</span> <span className="truncate">{m.content.slice(0, 120)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
