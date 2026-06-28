import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { usePremium, tierBadge, type Tier } from "@/lib/premium";
import { toast } from "sonner";
import { ShieldCheck, Check, X, Loader2, Plus, Trash2, FileSearch } from "lucide-react";
import { z } from "zod";
import { logAdminAction } from "@/lib/admin-audit";

const search = z.object({ verify: z.string().optional() });

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  validateSearch: (s) => search.parse(s),
});

type PaymentReq = {
  id: string; user_id: string; username: string; email: string; tier: Tier; duration: string;
  amount_idr: number; proof_note: string | null; whatsapp: string | null; status: string;
  verification_token: string; created_at: string;
};
type RedeemCode = { id: string; label: string; grants_tier: Tier; duration_days: number | null; max_uses: number | null; uses_count: number; active: boolean; created_at: string };

function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: premLoading } = usePremium();
  const nav = useNavigate();
  const { verify } = Route.useSearch();

  useEffect(() => {
    if (!authLoading && !user) nav({ to: "/auth" });
  }, [authLoading, user, nav]);

  if (authLoading || premLoading) {
    return <AppShell><div className="p-12 text-center text-muted-foreground"><Loader2 className="size-5 animate-spin inline" /> Memuat…</div></AppShell>;
  }
  if (!isAdmin) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md p-12 text-center">
          <ShieldCheck className="size-10 mx-auto text-muted-foreground" />
          <h1 className="font-display text-2xl font-bold mt-3">Akses ditolak</h1>
          <p className="text-sm text-muted-foreground mt-2">Hanya admin yang dapat mengakses dashboard ini.</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <div>
          <Badge variant="outline"><ShieldCheck className="size-3 mr-1" /> Admin</Badge>
          <h1 className="font-display text-3xl font-bold mt-2">Dashboard Admin</h1>
          <p className="text-muted-foreground text-sm">Kelola pembayaran, redeem code, dan setelan platform.</p>
        </div>

        <Tabs defaultValue="payments">
          <TabsList>
            <TabsTrigger value="payments">Pembayaran</TabsTrigger>
            <TabsTrigger value="codes">Redeem Codes</TabsTrigger>
            <TabsTrigger value="users">User & Premium</TabsTrigger>
            <TabsTrigger value="audit"><FileSearch className="size-3.5 mr-1" /> Audit Log</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <TabsContent value="payments" className="mt-4"><PaymentsTab focusToken={verify ?? null} adminId={user!.id} adminEmail={user!.email ?? null} /></TabsContent>
          <TabsContent value="codes" className="mt-4"><CodesTab adminId={user!.id} adminEmail={user!.email ?? null} /></TabsContent>
          <TabsContent value="users" className="mt-4"><UsersTab /></TabsContent>
          <TabsContent value="audit" className="mt-4"><AuditTab /></TabsContent>
          <TabsContent value="settings" className="mt-4"><SettingsTab /></TabsContent>
        </Tabs>
      </section>
    </AppShell>
  );
}

function PaymentsTab({ focusToken, adminId, adminEmail }: { focusToken: string | null; adminId: string; adminEmail: string | null }) {
  const [items, setItems] = useState<PaymentReq[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "verified" | "rejected">("pending");

  const load = useCallback(async () => {
    setLoading(true);
    const q = supabase.from("payment_requests").select("*").order("created_at", { ascending: false }).limit(200);
    const { data } = await q;
    setItems((data as PaymentReq[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const verify = async (row: PaymentReq, action: "verified" | "rejected") => {
    if (action === "verified") {
      if (!confirm(`Verifikasi & aktifkan ${row.tier} (${row.duration}) untuk @${row.username}?`)) return;
      const duration = row.duration;
      let expires: string | null = null;
      if (duration === "monthly") expires = new Date(Date.now() + 30 * 86400000).toISOString();
      else if (duration === "yearly") expires = new Date(Date.now() + 365 * 86400000).toISOString();
      const { error: subErr } = await supabase.from("premium_subscriptions").upsert({
        user_id: row.user_id, tier: row.tier, expires_at: expires, started_at: new Date().toISOString(),
        source: `payment:${row.id}`, updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (subErr) {
        toast.error(subErr.message);
        await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: "verify_payment", target_kind: "payment_request", target_id: row.id, target_label: `@${row.username} ${row.tier}/${row.duration}`, result: "failed", details: { error: subErr.message } });
        return;
      }
      await supabase.from("notifications").insert({
        user_id: row.user_id, title: "Premium Aktif!", body: `Paket ${row.tier} (${duration}) Anda telah diaktifkan oleh admin.`, kind: "success",
        related_kind: "payment", related_id: row.id, action_url: "/profile",
      });
    } else {
      if (!confirm(`Tolak permintaan ${row.tier} dari @${row.username}?`)) return;
      await supabase.from("notifications").insert({
        user_id: row.user_id, title: "Pembayaran Ditolak", body: `Permintaan ${row.tier} ditolak. Hubungi admin via WhatsApp.`, kind: "error",
        related_kind: "payment", related_id: row.id, action_url: "/payment",
      });
    }
    const { error } = await supabase.from("payment_requests").update({
      status: action, verified_at: new Date().toISOString(), verified_by: adminId,
    }).eq("id", row.id);
    if (error) {
      toast.error(error.message);
      await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: `${action}_payment`, target_kind: "payment_request", target_id: row.id, target_label: `@${row.username} ${row.tier}/${row.duration}`, result: "failed", details: { error: error.message } });
      return;
    }
    await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: action === "verified" ? "verify_payment" : "reject_payment", target_kind: "payment_request", target_id: row.id, target_label: `@${row.username} ${row.tier}/${row.duration}`, details: { amount_idr: row.amount_idr } });
    toast.success(action === "verified" ? "Diverifikasi & Premium aktif" : "Ditolak");
    load();
  };

  const undo = async (row: PaymentReq) => {
    if (!confirm(`Batalkan status "${row.status}" untuk @${row.username}? Premium tidak akan dicabut otomatis — kembalikan ke pending agar bisa diproses ulang.`)) return;
    const { error } = await supabase.from("payment_requests").update({ status: "pending", verified_at: null }).eq("id", row.id);
    if (error) { toast.error(error.message); return; }
    await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: "undo_payment_status", target_kind: "payment_request", target_id: row.id, target_label: `@${row.username}`, details: { from: row.status, to: "pending" } });
    toast.success("Dikembalikan ke pending");
    load();
  };

  const del = async (row: PaymentReq) => {
    if (!confirm(`HAPUS permanen request ini (@${row.username} – ${row.tier})? Aksi tidak bisa dibatalkan.`)) return;
    const { error } = await supabase.from("payment_requests").delete().eq("id", row.id);
    if (error) { toast.error(error.message); return; }
    await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: "delete_payment", target_kind: "payment_request", target_id: row.id, target_label: `@${row.username} ${row.tier}/${row.duration}`, details: { amount_idr: row.amount_idr, prev_status: row.status } });
    toast.success("Dihapus");
    load();
  };

  const filtered = items.filter(i => filter === "all" ? true : i.status === filter);
  const focused = focusToken ? items.find(i => i.verification_token === focusToken) : null;

  return (
    <div className="space-y-4">
      {focused && (
        <Card className="p-4 border-primary/60">
          <div className="text-xs text-[var(--cyan)] font-mono mb-2">VERIFIKASI VIA LINK</div>
          <PaymentRow row={focused} onAction={verify} onUndo={undo} onDelete={del} />
        </Card>
      )}
      <div className="flex items-center gap-2">
        {(["pending","verified","rejected","all"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`text-xs px-3 py-1.5 rounded-full border ${filter === f ? "bg-primary text-primary-foreground border-primary" : "border-border bg-secondary/40"}`}>{f}</button>
        ))}
        <Button variant="ghost" size="sm" onClick={load} className="ml-auto">Refresh</Button>
      </div>
      {loading ? <div className="text-sm text-muted-foreground p-6">Memuat…</div> : (
        <div className="space-y-2">
          {filtered.length === 0 && <Card className="p-6 text-center text-sm text-muted-foreground">Tidak ada data.</Card>}
          {filtered.map(row => <PaymentRow key={row.id} row={row} onAction={verify} onUndo={undo} onDelete={del} />)}
        </div>
      )}
    </div>
  );
}

function PaymentRow({ row, onAction, onUndo, onDelete }: {
  row: PaymentReq;
  onAction: (r: PaymentReq, a: "verified" | "rejected") => void;
  onUndo: (r: PaymentReq) => void;
  onDelete: (r: PaymentReq) => void;
}) {
  const b = tierBadge(row.tier);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xl">{b.icon}</span>
            <div className="font-semibold">{b.label} <span className="text-xs text-muted-foreground">({row.duration})</span></div>
            <Badge variant={row.status === "pending" ? "secondary" : row.status === "verified" ? "default" : "destructive"} className="text-[10px]">{row.status}</Badge>
          </div>
          <div className="text-xs text-muted-foreground space-y-0.5 font-mono">
            <div>Username: {row.username}</div>
            <div>Email: {row.email}</div>
            <div>WA: {row.whatsapp || "—"}</div>
            <div>Nominal: Rp{row.amount_idr.toLocaleString("id-ID")}</div>
            {row.proof_note && <div>Catatan: {row.proof_note}</div>}
            <div>Dibuat: {new Date(row.created_at).toLocaleString()}</div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          {row.status === "pending" ? (
            <>
              <Button size="sm" onClick={() => onAction(row, "verified")}><Check className="size-4" /> Verifikasi</Button>
              <Button size="sm" variant="destructive" onClick={() => onAction(row, "rejected")}><X className="size-4" /> Tolak</Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={() => onUndo(row)} title="Kembalikan ke pending jika salah pencet">↩ Undo</Button>
          )}
          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => onDelete(row)} title="Hapus permanen">
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

function CodesTab({ adminId, adminEmail }: { adminId: string; adminEmail: string | null }) {
  const [items, setItems] = useState<RedeemCode[]>([]);
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("PROMO");
  const [tier, setTier] = useState<Tier>("diamond");
  const [days, setDays] = useState<string>("");
  const [maxUses, setMaxUses] = useState<string>("");

  const load = useCallback(async () => {
    const { data } = await supabase.from("redeem_codes").select("id,label,grants_tier,duration_days,max_uses,uses_count,active,created_at").order("created_at", { ascending: false });
    setItems((data as RedeemCode[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!code) { toast.error("Kode tidak boleh kosong"); return; }
    const encoder = new TextEncoder();
    const hashBuf = await crypto.subtle.digest("SHA-256", encoder.encode(code));
    const hash = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, "0")).join("");
    const { error } = await supabase.from("redeem_codes").insert({
      code_hash: hash, label, grants_tier: tier,
      duration_days: days ? Number(days) : null,
      max_uses: maxUses ? Number(maxUses) : null,
      single_use_per_user: true, active: true,
    });
    if (error) { toast.error(error.message); return; }
    await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: "create_redeem_code", target_kind: "redeem_code", target_label: label, details: { tier, duration_days: days || null, max_uses: maxUses || null } });
    toast.success(`Kode "${code}" dibuat`);
    setCode(""); load();
  };

  const toggle = async (id: string, active: boolean, lbl: string) => {
    await supabase.from("redeem_codes").update({ active }).eq("id", id);
    await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: active ? "activate_redeem_code" : "deactivate_redeem_code", target_kind: "redeem_code", target_id: id, target_label: lbl });
    load();
  };
  const del = async (id: string, lbl: string) => {
    if (!confirm("Hapus kode?")) return;
    await supabase.from("redeem_codes").delete().eq("id", id);
    await logAdminAction({ admin_id: adminId, admin_email: adminEmail, action: "delete_redeem_code", target_kind: "redeem_code", target_id: id, target_label: lbl });
    load();
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Buat Kode Baru</h3>
        <div className="grid sm:grid-cols-5 gap-2">
          <div className="sm:col-span-2"><Label>Kode (plain)</Label><Input value={code} onChange={e => setCode(e.target.value)} placeholder="VCHESS-2025" /></div>
          <div><Label>Label</Label><Input value={label} onChange={e => setLabel(e.target.value)} /></div>
          <div><Label>Tier</Label>
            <select value={tier} onChange={e => setTier(e.target.value as Tier)} className="w-full h-10 rounded-md border border-border bg-background px-2 text-sm">
              <option value="bronze">Bronze</option><option value="gold">Gold</option><option value="diamond">Diamond</option><option value="family">Family</option>
            </select>
          </div>
          <div><Label>Durasi (hari)</Label><Input value={days} onChange={e => setDays(e.target.value)} placeholder="∞" /></div>
          <div className="sm:col-span-1"><Label>Max uses</Label><Input value={maxUses} onChange={e => setMaxUses(e.target.value)} placeholder="∞" /></div>
        </div>
        <Button onClick={add}><Plus className="size-4" /> Tambah Kode</Button>
        <p className="text-[11px] text-muted-foreground">Kode disimpan sebagai SHA-256 hash. Hanya hash yang ada di database.</p>
      </Card>

      <div className="space-y-2">
        {items.map(c => (
          <Card key={c.id} className="p-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="text-sm">
              <div className="font-mono font-semibold">{c.label}</div>
              <div className="text-xs text-muted-foreground">tier: {c.grants_tier} · durasi: {c.duration_days ?? "∞"}d · {c.uses_count}/{c.max_uses ?? "∞"} uses · {c.active ? "aktif" : "nonaktif"}</div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => toggle(c.id, !c.active, c.label)}>{c.active ? "Nonaktifkan" : "Aktifkan"}</Button>
              <Button size="sm" variant="destructive" onClick={() => del(c.id, c.label)}><Trash2 className="size-4" /></Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function UsersTab() {
  const [subs, setSubs] = useState<{ user_id: string; tier: Tier; expires_at: string | null }[]>([]);
  useEffect(() => {
    supabase.from("premium_subscriptions").select("user_id,tier,expires_at").order("updated_at", { ascending: false }).limit(100)
      .then(({ data }) => setSubs((data as { user_id: string; tier: Tier; expires_at: string | null }[]) ?? []));
  }, []);
  return (
    <Card className="p-4">
      <h3 className="font-semibold mb-3">Pelanggan Premium</h3>
      <div className="space-y-1 font-mono text-xs">
        {subs.map(s => (
          <div key={s.user_id} className="flex justify-between border-b border-border/60 py-1">
            <span>{s.user_id.slice(0, 8)}…</span>
            <span>{tierBadge(s.tier).icon} {s.tier}</span>
            <span className="text-muted-foreground">{s.expires_at ? new Date(s.expires_at).toLocaleDateString() : "∞"}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function SettingsTab() {
  const [s, setS] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("admin_settings").select("key,value");
    const o: Record<string, unknown> = {};
    (data as { key: string; value: unknown }[] ?? []).forEach(r => { o[r.key] = r.value; });
    setS(o); setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (key: string, value: unknown) => {
    const { error } = await supabase.from("admin_settings").upsert({ key, value: value as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) { toast.error(error.message); return; }
    toast.success("Tersimpan");
  };

  const str = (k: string) => (s[k] as string) ?? "";
  const setStr = (k: string, v: string) => setS({ ...s, [k]: v });
  const prices = (s.prices as Record<string, { monthly: number; yearly: number }>) ?? {};

  if (loading) return <div className="text-sm text-muted-foreground">Memuat…</div>;
  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Kontak & Rekening</h3>
        {[
          ["admin_email","Email Admin"],
          ["admin_whatsapp","Nomor WhatsApp Admin (cth 62…)"],
          ["bank_name","Nama Bank"],
          ["bank_account_name","Nama Pemilik Rekening"],
          ["bank_account_number","Nomor Rekening"],
          ["qris_url","URL Gambar QRIS"],
        ].map(([k,l]) => (
          <div key={k} className="flex items-end gap-2">
            <div className="flex-1"><Label>{l}</Label><Input value={str(k)} onChange={e => setStr(k, e.target.value)} /></div>
            <Button size="sm" onClick={() => save(k, str(k))}>Simpan</Button>
          </div>
        ))}
      </Card>
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Harga Paket (IDR)</h3>
        {(["bronze","gold","diamond","family"] as const).map(t => {
          const p = prices[t] ?? { monthly: 0, yearly: 0 };
          return (
            <div key={t} className="grid grid-cols-3 gap-2 items-end">
              <div className="capitalize text-sm font-semibold">{t}</div>
              <div><Label>Bulanan</Label><Input type="number" value={p.monthly} onChange={e => setS({ ...s, prices: { ...prices, [t]: { ...p, monthly: Number(e.target.value) } } })} /></div>
              <div><Label>Tahunan</Label><Input type="number" value={p.yearly} onChange={e => setS({ ...s, prices: { ...prices, [t]: { ...p, yearly: Number(e.target.value) } } })} /></div>
            </div>
          );
        })}
        <Button onClick={() => save("prices", prices)}>Simpan Harga</Button>
      </Card>
    </div>
  );
}

type AuditEntry = {
  id: string; admin_id: string; admin_email: string | null; action: string;
  target_kind: string; target_id: string | null; target_label: string | null;
  result: string; details: unknown; created_at: string;
};

function AuditTab() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [actionFilter, setActionFilter] = useState<string>("all");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(500);
    setItems((data as AuditEntry[]) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const actions = Array.from(new Set(items.map(i => i.action))).sort();
  const filtered = items.filter(i => {
    if (actionFilter !== "all" && i.action !== actionFilter) return false;
    if (!q.trim()) return true;
    const ql = q.toLowerCase();
    return (i.admin_email ?? "").toLowerCase().includes(ql)
      || (i.target_label ?? "").toLowerCase().includes(ql)
      || (i.target_id ?? "").toLowerCase().includes(ql)
      || i.action.toLowerCase().includes(ql);
  });

  return (
    <div className="space-y-3">
      <Card className="p-3 flex flex-wrap items-center gap-2">
        <Input placeholder="Cari email / target / action…" value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
        <select value={actionFilter} onChange={e => setActionFilter(e.target.value)} className="h-9 rounded-md border border-border bg-background px-2 text-sm">
          <option value="all">Semua aksi</option>
          {actions.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
        <Button variant="ghost" size="sm" onClick={load} className="ml-auto">Refresh</Button>
        <Badge variant="outline">{filtered.length} entri</Badge>
      </Card>

      {loading ? <div className="text-sm text-muted-foreground p-6 text-center">Memuat…</div> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-secondary/40 text-[10px] uppercase tracking-widest text-muted-foreground">
              <tr><th className="text-left p-2">Waktu</th><th className="text-left p-2">Admin</th><th className="text-left p-2">Aksi</th><th className="text-left p-2">Target</th><th className="text-left p-2">Hasil</th><th className="text-left p-2">Detail</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Belum ada audit entry.</td></tr>}
              {filtered.map(r => (
                <tr key={r.id} className="border-t border-border/60 align-top">
                  <td className="p-2 font-mono whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="p-2">{r.admin_email ?? r.admin_id.slice(0,8)+"…"}</td>
                  <td className="p-2 font-mono">{r.action}</td>
                  <td className="p-2"><div>{r.target_label ?? "—"}</div><div className="text-[10px] text-muted-foreground font-mono">{r.target_kind}{r.target_id ? ` · ${r.target_id.slice(0,8)}…` : ""}</div></td>
                  <td className="p-2"><Badge variant={r.result === "success" ? "default" : "destructive"} className="text-[10px]">{r.result}</Badge></td>
                  <td className="p-2 max-w-[260px]"><pre className="text-[10px] whitespace-pre-wrap break-words text-muted-foreground">{r.details ? JSON.stringify(r.details) : "—"}</pre></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
