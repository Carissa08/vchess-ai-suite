import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { coachChat } from "@/lib/ai.functions";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Send, Loader2, Brain } from "lucide-react";
import { TierGuard } from "@/components/TierGuard";

export const Route = createFileRoute("/coach")({ component: Coach });

const PERSONALITIES = [
  { id: "aggressive", emoji: "⚔️", label_id: "Aggressive", label_en: "Aggressive" },
  { id: "calm_grandmaster", emoji: "🧠", label_id: "Calm GM", label_en: "Calm GM" },
  { id: "tactical_monster", emoji: "🔥", label_id: "Tactical", label_en: "Tactical" },
  { id: "positional_expert", emoji: "🏛️", label_id: "Positional", label_en: "Positional" },
  { id: "friendly_beginner", emoji: "🌱", label_id: "Pemula", label_en: "Friendly" },
  { id: "elite_professional", emoji: "👑", label_id: "Elite Pro", label_en: "Elite Pro" },
];

type Msg = { role: "user" | "assistant"; content: string };

function Coach() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const chatFn = useServerFn(coachChat);
  const [personality, setPersonality] = useState("calm_grandmaster");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from("coach_messages").select("*").eq("user_id", user.id).order("created_at").limit(50)
      .then(({ data }) => {
        if (data?.length) setMessages(data.map(r => ({ role: r.role as any, content: r.content })));
        if (data?.[0]?.personality) setPersonality(data[0].personality);
      });
  }, [user]);

  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }); }, [messages, busy]);

  async function send() {
    const text = input.trim(); if (!text || busy) return;
    setInput("");
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setBusy(true);
    try {
      const r = await chatFn({ data: { message: text, personality, language: lang, history: messages.slice(-10) } });
      const updated = [...next, { role: "assistant" as const, content: r.reply }];
      setMessages(updated);
      if (user) {
        await supabase.from("coach_messages").insert([
          { user_id: user.id, role: "user", content: text, personality },
          { user_id: user.id, role: "assistant", content: r.reply, personality },
        ]);
        await supabase.from("profiles").update({ coach_personality: personality }).eq("user_id", user.id);
      }
    } catch (e: any) {
      toast.error(e?.message || "Coach error");
      setMessages(messages); // rollback
    } finally { setBusy(false); }
  }

  return (
    <AppShell>
      <TierGuard min="bronze" featureName="AI Coach">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-4">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-2"><Brain className="size-7 text-[var(--cyan)]" /> {t("coach_title")}</h1>
          <p className="text-muted-foreground mt-1">{t("coach_sub")}</p>
        </header>

        <div className="glass p-3">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 px-1">{t("coach_personality")}</div>
          <div className="flex flex-wrap gap-2">
            {PERSONALITIES.map(p => (
              <button
                key={p.id}
                onClick={() => setPersonality(p.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-mono border transition-colors ${
                  personality === p.id ? "bg-primary text-primary-foreground border-primary" : "border-border bg-secondary/40 hover:bg-secondary"
                }`}
              >
                {p.emoji} {lang === "id" ? p.label_id : p.label_en}
              </button>
            ))}
          </div>
        </div>

        <div className="glass p-4 flex flex-col h-[60vh]">
          <div ref={scroller} className="flex-1 overflow-auto pr-2 space-y-3">
            {messages.length === 0 && (
              <div className="text-center text-muted-foreground text-sm py-12">
                {lang === "id" ? "Mulai percakapan dengan AI Coach Anda." : "Start a conversation with your AI Coach."}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`max-w-[85%] ${m.role === "user" ? "ml-auto" : ""}`}>
                <div className={`px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap ${
                  m.role === "user" ? "bg-gradient-to-br from-[var(--cyan)]/30 to-[var(--violet)]/30 border border-[var(--cyan)]/40" : "bg-secondary/60 border border-border"
                }`}>
                  {m.content}
                </div>
              </div>
            ))}
            {busy && (
              <div className="bg-secondary/40 border border-border rounded-2xl px-4 py-2.5 max-w-[85%] text-sm text-muted-foreground flex items-center gap-2">
                <Loader2 className="size-3 animate-spin" /> {t("loading")}
              </div>
            )}
          </div>
          <div className="flex gap-2 pt-3 border-t border-border/60">
            <Textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={t("coach_placeholder")}
              className="resize-none bg-input/40"
            />
            <Button onClick={send} disabled={busy || !input.trim()} className="self-end gap-1.5">
              <Send className="size-4" /> {t("coach_send")}
            </Button>
          </div>
        </div>
      </div>
      </TierGuard>
    </AppShell>
  );
}
