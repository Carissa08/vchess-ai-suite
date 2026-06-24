import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { StalkerCard } from "@/components/StalkerCard";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { Download, Copy } from "lucide-react";

export const Route = createFileRoute("/u/$username")({
  component: PublicProfile,
  head: ({ params }) => ({
    meta: [
      { title: `@${params.username} — VchessAI` },
      { name: "description", content: `VchessAI profile of @${params.username}` },
      { property: "og:title", content: `@${params.username} — VchessAI` },
      { property: "og:description", content: `VchessAI profile of @${params.username}` },
    ],
  }),
});

function PublicProfile() {
  const { username } = Route.useParams();
  const { lang } = useI18n();
  const [profile, setProfile] = useState<any>(null);
  const [missing, setMissing] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.from("profiles").select("*").eq("username", username).maybeSingle()
      .then(({ data }) => { if (!data) setMissing(true); else setProfile(data); });
  }, [username]);

  async function download() {
    if (!cardRef.current) return;
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, backgroundColor: "#0a0a18" });
      const a = document.createElement("a"); a.download = `${username}-vchessai.png`; a.href = dataUrl; a.click();
    } catch (e: any) { toast.error(e?.message || "Failed"); }
  }
  function copyLink() {
    navigator.clipboard.writeText(window.location.href);
    toast.success(lang === "id" ? "Tautan disalin" : "Link copied");
  }

  if (missing) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md py-20 text-center space-y-4">
          <h1 className="text-3xl font-bold">@{username}</h1>
          <p className="text-muted-foreground">{lang === "id" ? "Profil tidak ditemukan." : "Profile not found."}</p>
          <Link to="/auth" className="text-[var(--cyan)] underline">{lang === "id" ? "Klaim username ini" : "Claim this username"}</Link>
        </div>
      </AppShell>
    );
  }
  if (!profile) return <AppShell><div className="p-10 text-center text-muted-foreground">…</div></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-12 space-y-6">
        <header className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="text-xs font-mono text-muted-foreground uppercase tracking-widest">vchess.ai · profile</div>
            <h1 className="text-3xl sm:text-4xl font-bold">{profile.display_name || profile.username}</h1>
            <div className="text-sm text-muted-foreground font-mono">@{profile.username}</div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copyLink}><Copy className="size-4" /></Button>
            <Button size="sm" onClick={download} className="bg-gradient-to-r from-[var(--cyan)] to-[var(--magenta)] text-background border-0">
              <Download className="size-4" /> PNG
            </Button>
          </div>
        </header>
        {profile.bio && <p className="text-muted-foreground max-w-xl">{profile.bio}</p>}
        <div className="overflow-auto -mx-4 px-4">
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
      </div>
    </AppShell>
  );
}
