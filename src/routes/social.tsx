import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Heart, MessageSquare, Share2, Image as ImageIcon, Send, Clock, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFeatureUsage } from "@/lib/feature-limits";
import { UsageBadge } from "@/components/UsageBadge";

export const Route = createFileRoute("/social")({ component: SocialPage });

type Post = {
  id: string; user_id: string; body: string | null; media_url: string | null; media_kind: string | null;
  expires_at: string | null; created_at: string;
  author?: { username: string };
  likes?: number; liked?: boolean; comments?: { id: string; body: string; user_id: string; created_at: string; username?: string }[];
};

function SocialPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const usage = useFeatureUsage("social_post");
  const [posts, setPosts] = useState<Post[]>([]);
  const [stories, setStories] = useState<Post[]>([]);
  const [body, setBody] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaKind, setMediaKind] = useState<"image"|"video"|"">("");
  const [asStory, setAsStory] = useState(false);
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});

  async function load() {
    const now = new Date().toISOString();
    const { data: feed } = await supabase.from("social_posts").select("*")
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .order("created_at", { ascending: false }).limit(30);
    const { data: storyRows } = await supabase.from("social_posts").select("*")
      .not("expires_at", "is", null).gt("expires_at", now).order("created_at", { ascending: false }).limit(20);
    const allIds = [...(feed||[]), ...(storyRows||[])].map(p => p.user_id);
    const uniq = [...new Set(allIds)];
    const { data: profs } = uniq.length ? await supabase.from("profiles").select("user_id, username").in("user_id", uniq) : { data: [] };
    const pmap = new Map((profs || []).map((p: any) => [p.user_id, p]));
    // likes
    const postIds = (feed || []).map(p => p.id);
    const { data: likes } = postIds.length ? await supabase.from("social_likes").select("post_id, user_id").in("post_id", postIds) : { data: [] };
    const { data: comments } = postIds.length ? await supabase.from("social_comments").select("*").in("post_id", postIds).order("created_at") : { data: [] };
    const cprofs = await supabase.from("profiles").select("user_id, username").in("user_id", [...new Set((comments||[]).map((c:any)=>c.user_id))]);
    const cmap = new Map((cprofs.data || []).map((p: any) => [p.user_id, p.username]));
    const enrich = (p: any): Post => {
      const ls = (likes || []).filter((l: any) => l.post_id === p.id);
      const cs = (comments || []).filter((c: any) => c.post_id === p.id).map((c: any) => ({ ...c, username: cmap.get(c.user_id) }));
      return { ...p, author: pmap.get(p.user_id) as any, likes: ls.length, liked: !!user && ls.some((l: any) => l.user_id === user.id), comments: cs };
    };
    setPosts((feed || []).filter(p => !p.expires_at).map(enrich));
    setStories((storyRows || []).map(enrich));
  }
  useEffect(() => { load(); }, [user]);

  async function publish() {
    if (!user) { toast.error(lang==="id"?"Masuk dulu":"Sign in"); return; }
    if (!body.trim() && !mediaUrl) { toast.error(lang==="id"?"Tulis sesuatu":"Write something"); return; }
    if (!usage.unlimited) { const r = await usage.consume(); if (!r.ok) { toast.error(lang==="id"?"Kuota post habis":"Post quota used"); return; } }
    const { error } = await supabase.from("social_posts").insert({
      user_id: user.id, body: body.trim() || null,
      media_url: mediaUrl || null, media_kind: mediaUrl ? (mediaKind || "image") : null,
      expires_at: asStory ? new Date(Date.now() + 24*60*60*1000).toISOString() : null,
    });
    if (error) toast.error(error.message);
    else { setBody(""); setMediaUrl(""); setMediaKind(""); load(); }
  }

  async function like(p: Post) {
    if (!user) return;
    if (p.liked) await supabase.from("social_likes").delete().eq("post_id", p.id).eq("user_id", user.id);
    else await supabase.from("social_likes").insert({ post_id: p.id, user_id: user.id });
    load();
  }
  async function comment(p: Post) {
    if (!user) return;
    const t = commentDraft[p.id]?.trim(); if (!t) return;
    await supabase.from("social_comments").insert({ post_id: p.id, user_id: user.id, body: t });
    setCommentDraft({ ...commentDraft, [p.id]: "" });
    load();
  }
  async function del(p: Post) {
    if (!user || p.user_id !== user.id) return;
    await supabase.from("social_posts").delete().eq("id", p.id); load();
  }
  function share(p: Post) {
    const url = `${window.location.origin}/social#post-${p.id}`;
    if (navigator.share) navigator.share({ url, title: "VchessAI", text: p.body || "" }).catch(()=>{});
    else { navigator.clipboard.writeText(url); toast.success(lang==="id"?"Link disalin":"Link copied"); }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10 space-y-6">
        <header className="flex items-end justify-between gap-3">
          <h1 className="text-3xl font-bold">{lang==="id"?"Feed":"Feed"}</h1>
          <UsageBadge usage={usage} feature="Post" />
        </header>

        {stories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {stories.map(s => (
              <div key={s.id} className="min-w-[88px] glass p-2 rounded-lg text-center">
                <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-[var(--cyan)] to-[var(--magenta)] grid place-items-center text-xs font-bold text-background">{s.author?.username?.[0]?.toUpperCase()}</div>
                <div className="text-[10px] mt-1 truncate">@{s.author?.username}</div>
                <div className="text-[9px] text-muted-foreground flex items-center justify-center gap-0.5"><Clock className="size-2.5" /> 24h</div>
              </div>
            ))}
          </div>
        )}

        {user && (
          <div className="glass p-4 space-y-2">
            <textarea value={body} onChange={e => setBody(e.target.value)} rows={2} placeholder={lang==="id"?"Apa yang sedang Anda pikirkan?":"What's on your mind?"}
              className="w-full bg-input/40 border border-border rounded p-2 text-sm" />
            <div className="flex gap-2 items-center text-xs">
              <ImageIcon className="size-4 text-muted-foreground" />
              <Input value={mediaUrl} onChange={e => setMediaUrl(e.target.value)} placeholder={lang==="id"?"URL gambar/video (opsional)":"Image/video URL (optional)"} className="flex-1" />
              <select value={mediaKind} onChange={e => setMediaKind(e.target.value as any)} className="bg-input/40 border border-border rounded px-2 py-1 text-xs">
                <option value="">—</option><option value="image">Image</option><option value="video">Video</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={asStory} onChange={e => setAsStory(e.target.checked)} /> {lang==="id"?"Story (24 jam)":"Story (24h)"}</label>
              <Button size="sm" onClick={publish} disabled={usage.blocked}><Send className="size-3.5" /> {lang==="id"?"Posting":"Post"}</Button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {posts.map(p => (
            <article key={p.id} id={`post-${p.id}`} className="glass p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">@{p.author?.username || "?"}</span>
                <span className="text-muted-foreground">{new Date(p.created_at).toLocaleString()}</span>
              </div>
              {p.body && <div className="text-sm whitespace-pre-wrap">{p.body}</div>}
              {p.media_url && p.media_kind === "video" ? (
                <video src={p.media_url} controls className="w-full rounded-lg" />
              ) : p.media_url ? (
                <img src={p.media_url} alt="" className="w-full rounded-lg" />
              ) : null}
              <div className="flex gap-3 text-xs items-center pt-1">
                <button onClick={() => like(p)} className={`flex items-center gap-1 ${p.liked ? "text-[var(--magenta)]" : "text-muted-foreground hover:text-foreground"}`}>
                  <Heart className={`size-4 ${p.liked ? "fill-current" : ""}`} /> {p.likes}
                </button>
                <span className="text-muted-foreground flex items-center gap-1"><MessageSquare className="size-4" /> {p.comments?.length || 0}</span>
                <button onClick={() => share(p)} className="text-muted-foreground hover:text-foreground"><Share2 className="size-4" /></button>
                {p.user_id === user?.id && <button onClick={() => del(p)} className="ml-auto text-red-400"><Trash2 className="size-4" /></button>}
              </div>
              {p.comments && p.comments.length > 0 && (
                <div className="space-y-1 text-xs pt-2 border-t border-border/30">
                  {p.comments.map(c => (
                    <div key={c.id}><span className="font-bold">@{c.username || "?"}</span> <span>{c.body}</span></div>
                  ))}
                </div>
              )}
              {user && (
                <div className="flex gap-2 pt-1">
                  <Input value={commentDraft[p.id] || ""} onChange={e => setCommentDraft({ ...commentDraft, [p.id]: e.target.value })} onKeyDown={e => e.key === "Enter" && comment(p)} placeholder={lang==="id"?"Komentar…":"Comment…"} className="text-xs h-8" />
                </div>
              )}
            </article>
          ))}
          {posts.length === 0 && <div className="glass p-6 text-center text-muted-foreground text-sm">{lang==="id"?"Belum ada postingan. Jadilah yang pertama.":"No posts yet. Be the first."}</div>}
        </div>
        {!user && <div className="text-center"><Link to="/auth" className="text-[var(--cyan)]">{lang==="id"?"Masuk untuk posting":"Sign in to post"}</Link></div>}
      </div>
    </AppShell>
  );
}
