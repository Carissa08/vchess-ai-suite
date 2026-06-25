import { Button } from "@/components/ui/button";
import { Download, Share2, Save } from "lucide-react";
import { toast } from "sonner";
import { buildPgn, downloadPgn, sharePgn, type ReplayMeta } from "@/lib/chess/replay";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

type Props = {
  meta: ReplayMeta;
  moves: string[];
  source: string;
  disabled?: boolean;
};

/** Download + share + save-to-library actions for any replay (Play / Twin / H2H / Analyzer). */
export function ReplayActions({ meta, moves, source, disabled }: Props) {
  const { lang } = useI18n();
  const { user } = useAuth();

  async function doDownload() {
    if (!moves.length) { toast.error(lang === "id" ? "Belum ada langkah" : "No moves yet"); return; }
    const pgn = buildPgn(meta, moves);
    downloadPgn(`vchess-${meta.white}-vs-${meta.black}`, pgn);
  }
  async function doShare() {
    if (!moves.length) { toast.error(lang === "id" ? "Belum ada langkah" : "No moves yet"); return; }
    const pgn = buildPgn(meta, moves);
    const r = await sharePgn(`${meta.white} vs ${meta.black}`, pgn);
    if (r === "clipboard") toast.success(lang === "id" ? "PGN disalin ke clipboard" : "PGN copied to clipboard");
    else if (r === "none") toast.error(lang === "id" ? "Share tidak tersedia" : "Share unavailable");
  }
  async function doSave() {
    if (!user) { toast.error(lang === "id" ? "Masuk dulu untuk menyimpan" : "Sign in to save"); return; }
    if (!moves.length) return;
    const pgn = buildPgn(meta, moves);
    const { error } = await supabase.from("saved_games").insert({
      user_id: user.id,
      pgn,
      white: meta.white,
      black: meta.black,
      result: meta.result || "*",
      event: meta.event || source,
      source,
    });
    if (error) toast.error(error.message);
    else toast.success(lang === "id" ? "Tersimpan ke library" : "Saved to library");
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={doDownload} disabled={disabled}>
        <Download className="size-4" /> PGN
      </Button>
      <Button size="sm" variant="outline" onClick={doShare} disabled={disabled}>
        <Share2 className="size-4" /> {lang === "id" ? "Bagikan" : "Share"}
      </Button>
      <Button size="sm" variant="outline" onClick={doSave} disabled={disabled}>
        <Save className="size-4" /> {lang === "id" ? "Simpan" : "Save"}
      </Button>
    </div>
  );
}
