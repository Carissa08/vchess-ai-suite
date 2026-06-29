import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";

export const Route = createFileRoute("/messages")({
  component: MessagesPage,
  validateSearch: (s: Record<string, unknown>) => ({ to: typeof s.to === "string" ? s.to : undefined }),
});

type Msg = { id: string; sender_id: string; recipient_id: string; body: string; read_at: string | null; created_at: string };
type Convo = { peer_id: string; username: string; last: string; unread: number; last_at: string };

function MessagesPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const search = useSearch({ from: "/messages" });
  const [convos, setConvos] = useState<Convo[]>([]);
  const [active, setActive] = useState<string | undefined>(search.to);
  const [activeUsername, setActiveUsername] = useState<string>("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [body, setBody] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  async function loadConvos() {
    if (!user) return;
    const { data } = await supabase.from("direct_messages").select("*")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order("created_at", { ascending: false }).limit(200);
    const peerMap = new Map<string, Convo>();
    for (const m of (data as Msg[]) || []) {
      const peer = m.sender_id === user.id ? m.recipient_id : m.sender_id;
      const c = peerMap.get(peer) || { peer_id: peer, username: "", last: "", unread: 0, last_at: m.created_at };
      if (!c.last) { c.last = m.body; c.last_at = m.created_at; }
      if (m.recipient_id === user.id && !m.read_at) c.unread++;
      peerMap.set(peer, c);
    }
    const peers = [...peerMap.keys()];
    if (peers.length) {
      const { data: profs } = await supabase.from("profiles").select("user_id, username").in("user_id", peers);
      (profs || []).forEach((p: any) => { const c = peerMap.get(p.user_id); if (c) c.username = p.username; });
    }
    setConvos([...peerMap.values()].sort((a, b) => b.last_at.localeCompare(a.last_at)));
  }

  async function loadMessages(peer: string) {
    if (!user) return;
    const { data } = await supabase.from("direct_messages").select("*")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${peer}),and(sender_id.eq.${peer},recipient_id.eq.${user.id})`)
      .order("created_at");
    setMessages((data as Msg[]) || []);
    // mark read
    await supabase.from("direct_messages").update({ read_at: new Date().toISOString() })
      .eq("recipient_id", user.id).eq("sender_id", peer).is("read_at", null);
    const { data: prof } = await supabase.from("profiles").select("username").eq("user_id", peer).maybeSingle();
    setActiveUsername(prof?.username || "");
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  useEffect(() => { loadConvos(); }, [user]);
  useEffect(() => { if (active) loadMessages(active); }, [active, user]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("dm-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages", filter: `recipient_id=eq.${user.id}` },
        () => { loadConvos(); if (active) loadMessages(active); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, active]);

  async function send() {
    if (!user || !active || !body.trim()) return;
    await supabase.from("direct_messages").insert({ sender_id: user.id, recipient_id: active, body: body.trim() });
    // notify recipient
    await supabase.from("notifications").insert({ user_id: active, title: lang==="id"?"Pesan baru":"New message",
      body: body.trim().slice(0, 80), kind: "dm", related_kind: "dm", action_url: `/messages?to=${user.id}` });
    setBody("");
    loadMessages(active); loadConvos();
  }

  if (!user) return <AppShell><div className="p-12 text-center"><Link to="/auth" className="text-[var(--cyan)]">{lang==="id"?"Masuk dulu":"Sign in"}</Link></div></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10">
        <h1 className="text-3xl font-bold mb-4 flex items-center gap-2"><MessageCircle className="size-7 text-[var(--cyan)]" /> {lang==="id"?"Pesan":"Messages"}</h1>
        <div className="glass grid grid-cols-1 md:grid-cols-[260px_1fr] min-h-[500px]">
          <div className="border-r border-border/60 overflow-auto">
            {convos.length === 0 && <div className="p-4 text-xs text-muted-foreground">{lang==="id"?"Belum ada percakapan. Mulai dari /friends.":"No conversations yet. Start from /friends."}</div>}
            {convos.map(c => (
              <button key={c.peer_id} onClick={() => setActive(c.peer_id)}
                className={`w-full text-left p-3 border-b border-border/30 hover:bg-secondary/30 ${active === c.peer_id ? "bg-secondary/50" : ""}`}>
                <div className="flex justify-between items-center">
                  <span className="font-bold text-sm">@{c.username || "?"}</span>
                  {c.unread > 0 && <span className="text-[10px] bg-[var(--magenta)] text-background px-1.5 rounded-full">{c.unread}</span>}
                </div>
                <div className="text-xs text-muted-foreground truncate">{c.last}</div>
              </button>
            ))}
          </div>
          <div className="flex flex-col">
            {active ? (
              <>
                <div className="px-4 py-3 border-b border-border/60 font-bold">@{activeUsername}</div>
                <div className="flex-1 overflow-auto p-4 space-y-2">
                  {messages.map(m => (
                    <div key={m.id} className={`max-w-[70%] px-3 py-2 rounded-lg text-sm ${m.sender_id === user.id ? "ml-auto bg-[var(--cyan)]/20" : "bg-secondary/50"}`}>
                      {m.body}
                      <div className="text-[10px] text-muted-foreground mt-0.5">{new Date(m.created_at).toLocaleTimeString()}</div>
                    </div>
                  ))}
                  <div ref={endRef} />
                </div>
                <div className="border-t border-border/60 p-3 flex gap-2">
                  <Input value={body} onChange={e => setBody(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} placeholder={lang==="id"?"Tulis pesan…":"Type a message…"} />
                  <Button onClick={send}><Send className="size-4" /></Button>
                </div>
              </>
            ) : (
              <div className="flex-1 grid place-items-center text-muted-foreground text-sm">{lang==="id"?"Pilih percakapan":"Select a conversation"}</div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
