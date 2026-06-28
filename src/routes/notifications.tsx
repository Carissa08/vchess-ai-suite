import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Bell, CheckCheck, ExternalLink, Inbox } from "lucide-react";

type Notif = {
  id: string; title: string; body: string | null; kind: string;
  read: boolean; created_at: string;
  related_kind: string | null; related_id: string | null; action_url: string | null;
};

export const Route = createFileRoute("/notifications")({ component: NotificationsPage });

function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Notif[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    setItems((data as Notif[]) ?? []);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ read: true }).eq("id", id);
    load();
  };
  const markAll = async () => {
    if (!user) return;
    await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
    load();
  };

  const filtered = items.filter(n => filter === "all" ? true : !n.read);
  const unreadCount = items.filter(n => !n.read).length;

  if (!user) return <AppShell><div className="p-12 text-center text-muted-foreground">Masuk untuk melihat notifikasi.</div></AppShell>;

  return (
    <AppShell>
      <section className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Bell className="size-5" />
            <h1 className="font-display text-2xl font-bold">Notifikasi</h1>
            {unreadCount > 0 && <Badge>{unreadCount} baru</Badge>}
          </div>
          <div className="flex gap-2">
            <Button variant={filter==="all"?"default":"outline"} size="sm" onClick={() => setFilter("all")}>Semua</Button>
            <Button variant={filter==="unread"?"default":"outline"} size="sm" onClick={() => setFilter("unread")}>Belum dibaca</Button>
            <Button variant="outline" size="sm" onClick={markAll}><CheckCheck className="size-4" /> Tandai semua</Button>
          </div>
        </div>
        {filtered.length === 0 && (
          <Card className="p-8 text-sm text-muted-foreground text-center space-y-2">
            <Inbox className="size-8 mx-auto opacity-50" />
            <div>Tidak ada notifikasi {filter === "unread" ? "yang belum dibaca" : ""}.</div>
          </Card>
        )}
        <div className="space-y-2">
          {filtered.map(n => (
            <Card key={n.id} className={`p-4 transition ${!n.read ? "border-primary/60 bg-primary/5" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!n.read && <span className="size-2 rounded-full bg-[var(--cyan)]" />}
                    <div className="font-semibold text-sm">{n.title}</div>
                    {n.related_kind && <Badge variant="outline" className="text-[10px]">{n.related_kind}</Badge>}
                  </div>
                  {n.body && <div className="text-xs text-muted-foreground mt-1">{n.body}</div>}
                  <div className="flex items-center gap-2 mt-2">
                    {n.action_url && (
                      <Button asChild size="sm" variant="outline" onClick={() => !n.read && markRead(n.id)}>
                        <Link to={n.action_url as any}><ExternalLink className="size-3 mr-1" /> Lihat detail</Link>
                      </Button>
                    )}
                    {!n.read && (
                      <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}><CheckCheck className="size-3 mr-1" /> Tandai dibaca</Button>
                    )}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap">{new Date(n.created_at).toLocaleString()}</span>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
