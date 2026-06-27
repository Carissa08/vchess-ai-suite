import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { fetchAdminSettings, tierBadge, type Tier } from "@/lib/premium";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Copy, MessageCircle } from "lucide-react";
import { z } from "zod";

const search = z.object({
  tier: z.enum(["bronze","gold","diamond","family"]).default("gold"),
  cycle: z.enum(["monthly","yearly"]).default("monthly"),
});

export const Route = createFileRoute("/payment")({
  component: PaymentPage,
  validateSearch: (s) => search.parse(s),
});

type Prices = Record<Tier, { monthly: number; yearly: number }>;

function fmtIDR(n: number) { return "Rp" + n.toLocaleString("id-ID"); }

function PaymentPage() {
  const { tier, cycle } = Route.useSearch();
  const { user } = useAuth();
  const nav = useNavigate();
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [username, setUsername] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => { fetchAdminSettings().then(setSettings); }, []);
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("username,whatsapp").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => {
        if (data?.username) setUsername(data.username);
        if (data?.whatsapp) setWhatsapp(data.whatsapp);
      });
  }, [user]);

  const prices = settings.prices as Prices | undefined;
  const tierPrice = prices?.[tier as keyof Prices];
  const amount = cycle === "yearly" ? (tierPrice?.yearly ?? 0) : (tierPrice?.monthly ?? 0);
  const wa = (settings.admin_whatsapp as string) ?? "6283166962111";
  const bankName = (settings.bank_name as string) ?? "";
  const bankOwner = (settings.bank_account_name as string) ?? "";
  const bankNo = (settings.bank_account_number as string) ?? "";
  const qris = (settings.qris_url as string) ?? "";
  const b = tierBadge(tier);

  const copy = (v: string) => { navigator.clipboard.writeText(v); toast.success("Disalin"); };

  const submit = async () => {
    if (!user) { toast.error("Silakan masuk dulu"); nav({ to: "/auth" }); return; }
    if (!username) { toast.error("Isi username"); return; }
    setSubmitting(true);
    const { data, error } = await supabase.from("payment_requests").insert({
      user_id: user.id,
      username, email: user.email ?? "",
      tier, duration: cycle === "yearly" ? "yearly" : "monthly",
      amount_idr: amount, proof_note: note, whatsapp,
    }).select("verification_token").single();
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    const verifyUrl = `${window.location.origin}/admin?verify=${data.verification_token}`;
    const msg = `Halo Admin VChess AI, saya ingin berlangganan paket ${b.label}. Username saya: ${username}. Mohon informasi pembayaran.\n\n— Detail —\nSiklus: ${cycle === "yearly" ? "Tahunan" : "Bulanan"}\nNominal: ${fmtIDR(amount)}\nEmail: ${user.email}\nLink verifikasi (admin): ${verifyUrl}`;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank");
    toast.success("Permintaan dibuat. Lanjutkan ke WhatsApp.");
  };

  return (
    <AppShell>
      <section className="mx-auto max-w-3xl px-4 py-12 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Pembayaran Premium</h1>
          <p className="text-muted-foreground mt-1">Transfer manual lalu kirim bukti ke admin via WhatsApp.</p>
        </div>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{b.icon}</span>
              <div>
                <div className="text-sm text-muted-foreground">Paket dipilih</div>
                <div className="font-display text-xl font-bold">{b.label} — {cycle === "monthly" ? "Bulanan" : "Tahunan"}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Nominal</div>
              <div className="font-mono text-2xl text-[var(--cyan)]">{fmtIDR(amount)}</div>
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-semibold">Detail Transfer</h2>
          <Row label="Bank" value={bankName} onCopy={copy} />
          <Row label="Pemilik Rekening" value={bankOwner} onCopy={copy} />
          <Row label="Nomor Rekening" value={bankNo} onCopy={copy} />
          <Row label="Nominal" value={fmtIDR(amount)} onCopy={copy} />
          {qris && (
            <div className="pt-2">
              <Label>QRIS</Label>
              <img src={qris} alt="QRIS" className="mt-2 max-w-[240px] rounded-md border border-border" />
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-semibold">Data Anda</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <div><Label>Username</Label><Input value={username} onChange={e => setUsername(e.target.value)} placeholder="username Anda" /></div>
            <div><Label>WhatsApp</Label><Input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="contoh: 6283166962111" /></div>
          </div>
          <div><Label>Catatan (opsional)</Label><Input value={note} onChange={e => setNote(e.target.value)} placeholder="mis. transfer dari BCA 0987" /></div>
          <Button onClick={submit} disabled={submitting} className="w-full gap-2">
            <MessageCircle className="size-4" /> Hubungi Admin via WhatsApp
          </Button>
          <p className="text-[11px] text-muted-foreground">Tombol akan membuka WhatsApp dengan pesan otomatis berisi data pemesanan + link verifikasi untuk admin. Setelah admin verifikasi, Premium aktif otomatis.</p>
        </Card>
      </section>
    </AppShell>
  );
}

function Row({ label, value, onCopy }: { label: string; value: string; onCopy: (v: string) => void }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 pb-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className="font-mono text-sm">{value || "—"}</span>
        {value && <Button size="icon" variant="ghost" onClick={() => onCopy(value)}><Copy className="size-3.5" /></Button>}
      </div>
    </div>
  );
}
