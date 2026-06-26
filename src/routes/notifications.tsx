import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Bell, CheckCheck } from "lucide-react";

type Notif = { id: string; title: string; body: string | null; kind: string; read: boolean; created_at: string };

export const Route = createFileRoute("/notifications")({ component: NotificationsPage });

function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Notif[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
    setItems((data as Notif[]) ?? []);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const markAll = async () => {
    if (!user) return;
    await supabase.from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
    load();
  };

  return (
    <AppShell>
      <section className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><Bell className="size-5" /><h1 className="font-display text-2xl font-bold">Notifikasi</h1></div>
          <Button variant="outline" size="sm" onClick={markAll}><CheckCheck className="size-4" /> Tandai semua dibaca</Button>
        </div>
        {items.length === 0 && <Card className="p-6 text-sm text-muted-foreground text-center">Belum ada notifikasi.</Card>}
        <div className="space-y-2">
          {items.map(n => (
            <Card key={n.id} className={`p-4 ${!n.read ? "border-primary/60" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">{n.title}</div>
                  {n.body && <div className="text-xs text-muted-foreground mt-1">{n.body}</div>}
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">{new Date(n.created_at).toLocaleString()}</span>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
