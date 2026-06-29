import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { Users, UserPlus, UserCheck, UserX, Ban, MessageCircle, Search } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/friends")({ component: FriendsPage });

type Profile = { user_id: string; username: string; display_name: string | null; avatar_url: string | null };
type FriendRow = { id: string; requester_id: string; addressee_id: string; status: string; profile?: Profile };

function FriendsPage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [rows, setRows] = useState<FriendRow[]>([]);

  async function load() {
    if (!user) return;
    const { data } = await supabase.from("friendships").select("*").or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
    const ids = (data || []).flatMap(r => [r.requester_id, r.addressee_id]).filter(id => id !== user.id);
    const { data: profs } = ids.length ? await supabase.from("profiles").select("user_id, username, display_name, avatar_url").in("user_id", ids) : { data: [] };
    const pmap = new Map((profs || []).map((p: any) => [p.user_id, p as Profile]));
    setRows((data || []).map(r => ({ ...r, profile: pmap.get(r.requester_id === user.id ? r.addressee_id : r.requester_id) })));
  }
  useEffect(() => { load(); }, [user]);

  async function search() {
    if (!q.trim()) return;
    const { data } = await supabase.from("profiles").select("user_id, username, display_name, avatar_url")
      .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).neq("user_id", user?.id || "").limit(20);
    setResults((data as Profile[]) || []);
  }

  async function request(addressee_id: string) {
    if (!user) return;
    const { error } = await supabase.from("friendships").insert({ requester_id: user.id, addressee_id, status: "pending" });
    if (error) toast.error(error.message); else { toast.success(lang==="id"?"Permintaan terkirim":"Request sent"); load(); }
  }
  async function update(id: string, status: string) {
    await supabase.from("friendships").update({ status }).eq("id", id);
    load();
  }
  async function remove(id: string) {
    await supabase.from("friendships").delete().eq("id", id);
    load();
  }

  if (!user) return <AppShell><div className="p-12 text-center"><Link to="/auth" className="text-[var(--cyan)]">{lang==="id"?"Masuk dulu":"Sign in"}</Link></div></AppShell>;

  const pending = rows.filter(r => r.status === "pending" && r.addressee_id === user.id);
  const sent = rows.filter(r => r.status === "pending" && r.requester_id === user.id);
  const accepted = rows.filter(r => r.status === "accepted");
  const blocked = rows.filter(r => r.status === "blocked");

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl font-bold flex items-center gap-2"><Users className="size-7 text-[var(--cyan)]" /> {lang==="id"?"Teman":"Friends"}</h1>
        </header>

        <div className="glass p-4 space-y-2">
          <div className="flex gap-2">
            <Input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && search()} placeholder={lang==="id"?"Cari username / nama…":"Search username / name…"} />
            <Button onClick={search}><Search className="size-4" /></Button>
          </div>
          <div className="space-y-1">
            {results.map(p => (
              <div key={p.user_id} className="flex items-center gap-2 p-2 hover:bg-secondary/30 rounded">
                <div className="flex-1"><span className="font-bold">@{p.username}</span> <span className="text-xs text-muted-foreground">{p.display_name || ""}</span></div>
                <Button size="sm" variant="outline" onClick={() => request(p.user_id)}><UserPlus className="size-3.5" /></Button>
              </div>
            ))}
          </div>
        </div>

        {pending.length > 0 && (
          <Section title={lang==="id"?"Permintaan masuk":"Incoming requests"}>
            {pending.map(r => (
              <Row key={r.id} p={r.profile}>
                <Button size="sm" onClick={() => update(r.id, "accepted")}><UserCheck className="size-3.5" /></Button>
                <Button size="sm" variant="outline" onClick={() => remove(r.id)}><UserX className="size-3.5" /></Button>
              </Row>
            ))}
          </Section>
        )}

        <Section title={lang==="id"?`Teman (${accepted.length})`:`Friends (${accepted.length})`}>
          {accepted.map(r => (
            <Row key={r.id} p={r.profile}>
              <Button size="sm" variant="outline" asChild>
                <Link to="/messages" search={{ to: r.profile?.user_id } as any}><MessageCircle className="size-3.5" /></Link>
              </Button>
              <Button size="sm" variant="ghost" onClick={() => update(r.id, "blocked")}><Ban className="size-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => remove(r.id)}><UserX className="size-3.5" /></Button>
            </Row>
          ))}
          {accepted.length === 0 && <div className="text-xs text-muted-foreground p-2">{lang==="id"?"Belum ada teman.":"No friends yet."}</div>}
        </Section>

        {sent.length > 0 && (
          <Section title={lang==="id"?"Permintaan terkirim":"Sent requests"}>
            {sent.map(r => <Row key={r.id} p={r.profile}><Button size="sm" variant="ghost" onClick={() => remove(r.id)}>{lang==="id"?"Batal":"Cancel"}</Button></Row>)}
          </Section>
        )}

        {blocked.length > 0 && (
          <Section title={lang==="id"?"Diblokir":"Blocked"}>
            {blocked.map(r => <Row key={r.id} p={r.profile}><Button size="sm" variant="ghost" onClick={() => remove(r.id)}>{lang==="id"?"Buka blokir":"Unblock"}</Button></Row>)}
          </Section>
        )}
      </div>
    </AppShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass p-3 space-y-1">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">{title}</div>
      {children}
    </div>
  );
}
function Row({ p, children }: { p?: Profile; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 p-2 hover:bg-secondary/30 rounded">
      <div className="flex-1"><span className="font-bold">@{p?.username || "?"}</span> <span className="text-xs text-muted-foreground">{p?.display_name || ""}</span></div>
      {children}
    </div>
  );
}
