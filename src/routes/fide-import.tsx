import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Flag, Trash2, Plus } from "lucide-react";

export const Route = createFileRoute("/fide-import")({ component: FidePage });

type FideGame = {
  id: string; tournament: string | null; white_name: string; black_name: string;
  white_rating: number | null; black_rating: number | null; result: string;
  played_on: string | null; time_class: string | null; pgn: string | null;
};

function FidePage() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const [games, setGames] = useState<FideGame[]>([]);
  const [f, setF] = useState({ tournament: "", white_name: "", black_name: "", white_rating: "", black_rating: "", result: "1-0", played_on: "", time_class: "classical", pgn: "" });
  const [fideId, setFideId] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!user) return;
    const { data } = await supabase.from("fide_games").select("*").eq("user_id", user.id).order("played_on", { ascending: false });
    setGames((data as FideGame[]) || []);
  }
  useEffect(() => { load(); }, [user]);

  async function save() {
    if (!user) return;
    if (!f.white_name || !f.black_name) { toast.error(lang==="id"?"Nama pemain wajib":"Player names required"); return; }
    setSaving(true);
    const { error } = await supabase.from("fide_games").insert({
      user_id: user.id,
      tournament: f.tournament || null,
      white_name: f.white_name, black_name: f.black_name,
      white_rating: f.white_rating ? parseInt(f.white_rating) : null,
      black_rating: f.black_rating ? parseInt(f.black_rating) : null,
      result: f.result, played_on: f.played_on || null,
      time_class: f.time_class, pgn: f.pgn || null, source: "manual",
    });
    setSaving(false);
    if (error) toast.error(error.message);
    else { toast.success(lang==="id"?"Game FIDE tersimpan":"FIDE game saved"); setF({ ...f, white_name: "", black_name: "", pgn: "" }); load(); }
  }

  async function saveFideId() {
    if (!user || !fideId) return;
    await supabase.from("profiles").update({ fide_id: fideId }).eq("user_id", user.id);
    toast.success(lang==="id"?"FIDE ID disimpan — akan muncul di Insights":"FIDE ID saved — will show in Insights");
  }

  async function del(id: string) {
    await supabase.from("fide_games").delete().eq("id", id);
    load();
  }

  if (!user) return <AppShell><div className="p-12 text-center"><Link to="/auth" className="text-[var(--cyan)]">{lang==="id"?"Masuk dulu":"Sign in"}</Link></div></AppShell>;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-6">
        <header>
          <h1 className="text-3xl font-bold flex items-center gap-2"><Flag className="size-7 text-[var(--cyan)]" /> FIDE Games</h1>
          <p className="text-muted-foreground mt-1">{lang==="id"?"Input manual game turnamen / klasik untuk dimasukkan ke Chess Insights.":"Manually add tournament/classical games to feed into Chess Insights."}</p>
        </header>

        <div className="glass p-4 space-y-2">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">FIDE ID</div>
          <div className="flex gap-2">
            <Input value={fideId} onChange={e => setFideId(e.target.value)} placeholder="e.g. 12345678" />
            <Button onClick={saveFideId}>{lang==="id"?"Simpan":"Save"}</Button>
          </div>
          <p className="text-xs text-muted-foreground">{lang==="id"?"FIDE belum membuka API game publik resmi — tambah game manual di bawah, atau tempel PGN dari ratings.fide.com.":"FIDE has no public games API yet — add games manually below or paste PGN from ratings.fide.com."}</p>
        </div>

        <div className="glass p-4 space-y-3">
          <div className="font-bold flex items-center gap-2"><Plus className="size-4" /> {lang==="id"?"Tambah Game":"Add Game"}</div>
          <div className="grid sm:grid-cols-2 gap-2">
            <Input placeholder={lang==="id"?"Turnamen":"Tournament"} value={f.tournament} onChange={e => setF({...f, tournament: e.target.value})} />
            <Input type="date" value={f.played_on} onChange={e => setF({...f, played_on: e.target.value})} />
            <Input placeholder={lang==="id"?"Putih (nama)":"White (name)"} value={f.white_name} onChange={e => setF({...f, white_name: e.target.value})} />
            <Input placeholder={lang==="id"?"Hitam (nama)":"Black (name)"} value={f.black_name} onChange={e => setF({...f, black_name: e.target.value})} />
            <Input type="number" placeholder="White rating" value={f.white_rating} onChange={e => setF({...f, white_rating: e.target.value})} />
            <Input type="number" placeholder="Black rating" value={f.black_rating} onChange={e => setF({...f, black_rating: e.target.value})} />
            <select value={f.result} onChange={e => setF({...f, result: e.target.value})} className="bg-input/40 border border-border rounded px-2 text-sm">
              <option value="1-0">1-0</option><option value="0-1">0-1</option><option value="1/2-1/2">½-½</option>
            </select>
            <select value={f.time_class} onChange={e => setF({...f, time_class: e.target.value})} className="bg-input/40 border border-border rounded px-2 text-sm">
              <option value="classical">Classical</option><option value="rapid">Rapid</option><option value="blitz">Blitz</option>
            </select>
          </div>
          <textarea rows={3} placeholder="PGN (opsional)" value={f.pgn} onChange={e => setF({...f, pgn: e.target.value})}
            className="w-full bg-input/40 border border-border rounded p-2 text-xs font-mono" />
          <Button onClick={save} disabled={saving}>{lang==="id"?"Simpan":"Save"}</Button>
        </div>

        <div className="space-y-2">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{lang==="id"?"Game tersimpan":"Saved games"} ({games.length})</div>
          {games.map(g => (
            <div key={g.id} className="glass p-3 flex items-center gap-3 text-sm">
              <div className="flex-1">
                <div className="font-bold">{g.white_name} <span className="text-muted-foreground">vs</span> {g.black_name}</div>
                <div className="text-xs text-muted-foreground">{g.tournament || "—"} · {g.played_on || "—"} · {g.time_class}</div>
              </div>
              <div className="font-mono font-bold">{g.result}</div>
              <button onClick={() => del(g.id)} className="text-red-400 hover:bg-red-500/10 p-1 rounded"><Trash2 className="size-4" /></button>
            </div>
          ))}
          {games.length === 0 && <div className="text-xs text-muted-foreground">{lang==="id"?"Belum ada game.":"No games yet."}</div>}
        </div>
      </div>
    </AppShell>
  );
}
