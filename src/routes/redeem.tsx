import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Gift } from "lucide-react";
import { usePremium } from "@/lib/premium";

export const Route = createFileRoute("/redeem")({ component: RedeemPage });

function RedeemPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { refresh } = usePremium();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) { nav({ to: "/auth" }); return; }
    if (!code.trim()) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("redeem_code", { _code: code.trim() });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    const res = data as { ok: boolean; error?: string; tier?: string };
    if (!res.ok) {
      const map: Record<string, string> = {
        invalid_code: "Kode tidak valid",
        already_redeemed: "Kode sudah pernah dipakai",
        code_exhausted: "Kuota kode habis",
        not_authenticated: "Silakan masuk dulu",
      };
      toast.error(map[res.error ?? ""] ?? res.error ?? "Gagal");
      return;
    }
    toast.success(`Berhasil! Tier ${res.tier} aktif.`);
    setCode("");
    await refresh();
    nav({ to: "/profile" });
  };

  return (
    <AppShell>
      <section className="mx-auto max-w-md px-4 py-16">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Gift className="size-5 text-[var(--cyan)]" />
            <h1 className="font-display text-2xl font-bold">Redeem Code</h1>
          </div>
          <p className="text-sm text-muted-foreground">Masukkan kode untuk aktivasi paket premium.</p>
          <div>
            <Label>Kode</Label>
            <Input value={code} onChange={e => setCode(e.target.value)} placeholder="VCHESS-XXXX-XXXX" autoFocus />
          </div>
          <Button onClick={submit} disabled={busy} className="w-full">{busy ? "Memproses…" : "Aktifkan"}</Button>
          <p className="text-[11px] text-muted-foreground">Kode diverifikasi oleh server. Tidak ada kode yang tersimpan di aplikasi.</p>
        </Card>
      </section>
    </AppShell>
  );
}
