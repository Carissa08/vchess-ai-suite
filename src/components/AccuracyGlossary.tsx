import { Card } from "@/components/ui/card";

type Item = { icon: string; symbol: string; name: string; color: string; desc: string };

const ITEMS: Item[] = [
  { icon: "‼️", symbol: "!!", name: "Brilian", color: "text-cyan-300",
    desc: "Langkah pengorbanan (bertujuan skakmat, unggul material, atau unggul posisi) dan sulit ditemukan." },
  { icon: "❗", symbol: "!", name: "Bagus", color: "text-blue-300",
    desc: "Langkah yang mengubah arah permainan." },
  { icon: "📖", symbol: "B", name: "Buku", color: "text-amber-300",
    desc: "Langkah pembukaan konvensional dari teori." },
  { icon: "⭐", symbol: "★", name: "Terbaik", color: "text-emerald-400",
    desc: "Pilihan teratas mesin catur." },
  { icon: "👍", symbol: "✓+", name: "Sangat Baik", color: "text-emerald-300",
    desc: "Hampir sebagus langkah terbaiknya." },
  { icon: "✅", symbol: "✓", name: "Baik", color: "text-emerald-200",
    desc: "Langkah yang bagus, tetapi bukan yang terbaik." },
  { icon: "⁉️", symbol: "?!", name: "Tidak Akurat", color: "text-yellow-300",
    desc: "Langkah lemah." },
  { icon: "❓", symbol: "?", name: "Kesalahan", color: "text-orange-400",
    desc: "Langkah jelek yang langsung membuat posisi Anda buruk." },
  { icon: "❌", symbol: "×", name: "Terlewat", color: "text-rose-300",
    desc: "Melewatkan peluang taktis atau peluang untuk menghukum lawan." },
  { icon: "⁇", symbol: "??", name: "Blunder", color: "text-red-500",
    desc: "Langkah sangat buruk yang juga kehilangan materi atau permainan." },
];

const SCORES: { name: string; desc: string }[] = [
  { name: "Akurasi (0–100)", desc: "Skor yang mengukur keakuratan langkah Anda dibandingkan langkah terbaik komputer." },
  { name: "Rating Permainan", desc: "Perkiraan rating seorang pemain berdasarkan satu permainan ini." },
  { name: "Pembukaan", desc: "Nilai seberapa bagus pemain memainkan fase pembukaan." },
  { name: "Permainan Tengah", desc: "Nilai seberapa bagus pemain memainkan fase tengah." },
  { name: "Permainan Akhir", desc: "Nilai seberapa bagus pemain memainkan fase akhir." },
];

export function AccuracyGlossary() {
  return (
    <Card className="p-4 space-y-4">
      <div>
        <h3 className="font-display text-lg font-bold">Legenda Akurasi & Klasifikasi Langkah</h3>
        <p className="text-xs text-muted-foreground">Simbol dan istilah pada ulasan permainan.</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-2">
        {ITEMS.map(it => (
          <div key={it.name} className="flex items-start gap-3 rounded-md bg-secondary/30 p-2.5">
            <div className={`w-9 h-9 grid place-items-center rounded-md bg-background/60 font-mono font-bold ${it.color}`}>{it.symbol}</div>
            <div className="min-w-0">
              <div className={`text-sm font-semibold ${it.color}`}>{it.name} <span className="text-base align-middle">{it.icon}</span></div>
              <div className="text-xs text-muted-foreground leading-snug">{it.desc}</div>
            </div>
          </div>
        ))}
      </div>
      <div>
        <h4 className="text-sm font-semibold mb-2">Skor Permainan</h4>
        <div className="space-y-1.5">
          {SCORES.map(s => (
            <div key={s.name} className="text-xs">
              <span className="font-semibold text-foreground">{s.name}</span>
              <span className="text-muted-foreground"> — {s.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
