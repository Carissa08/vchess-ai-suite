import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-3-flash-preview";

async function callGateway(messages: Array<{ role: string; content: string }>, model = DEFAULT_MODEL) {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
  const r = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
    body: JSON.stringify({ model, messages, temperature: 0.6 }),
  });
  if (r.status === 429) throw new Error("Rate limit exceeded — silakan coba lagi nanti.");
  if (r.status === 402) throw new Error("Kredit AI habis — tambahkan kredit di workspace.");
  if (!r.ok) throw new Error(`AI gateway error ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return (j.choices?.[0]?.message?.content as string) || "";
}

const ReviewInput = z.object({
  pgn: z.string().min(10).max(20000),
  language: z.enum(["id", "en"]).default("id"),
  classifications: z.array(z.object({
    ply: z.number(),
    san: z.string(),
    classification: z.string(),
    evalDelta: z.number(),
  })).max(200),
});

export const reviewGame = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ReviewInput.parse(d))
  .handler(async ({ data }) => {
    const lang = data.language === "id" ? "Bahasa Indonesia" : "English";
    const movesSummary = data.classifications
      .map((m) => `#${m.ply} ${m.san} [${m.classification}, Δ${m.evalDelta}]`)
      .join("  ");
    const sys = `You are VchessAI, a sharp chess coach. Analyze games concisely. Respond in ${lang}. Use 4 short sections with markdown: "Ringkasan/Summary", "Momen Kritis/Critical Moments", "Kekuatan/Strengths", "Rekomendasi Latihan/Training Recommendations". Keep under 300 words.`;
    const usr = `PGN:\n${data.pgn}\n\nMove classifications:\n${movesSummary}\n\nGive a hybrid Stockfish + AI style review.`;
    const text = await callGateway([
      { role: "system", content: sys },
      { role: "user", content: usr },
    ]);
    return { review: text };
  });

const ChatInput = z.object({
  message: z.string().min(1).max(4000),
  personality: z.string().default("calm_grandmaster"),
  language: z.enum(["id", "en"]).default("id"),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })).max(20).default([]),
});

const PERSONALITY_PROMPT: Record<string, string> = {
  aggressive: "You are an Aggressive Coach who pushes for attacking, sacrificial play. Direct, energetic, brief.",
  calm_grandmaster: "You are a Calm Grandmaster — patient, precise, positional. Explain ideas clearly.",
  tactical_monster: "You are a Tactical Monster — pattern-driven, sharp combinations, calculation-focused.",
  positional_expert: "You are a Positional Expert — pawn structures, piece coordination, long-term plans.",
  friendly_beginner: "You are a Friendly Beginner Coach — warm, simple language, encouraging.",
  elite_professional: "You are an Elite Professional Coach — rigorous, deep openings, modern engine-aligned ideas.",
};

export const coachChat = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ChatInput.parse(d))
  .handler(async ({ data }) => {
    const persona = PERSONALITY_PROMPT[data.personality] || PERSONALITY_PROMPT.calm_grandmaster;
    const lang = data.language === "id" ? "Bahasa Indonesia" : "English";
    const sys = `${persona}\nAlways reply in ${lang}. Keep responses focused on chess: openings, tactics, strategy, endgames, training plans. Use short paragraphs and bullet points.`;
    const messages = [
      { role: "system", content: sys },
      ...data.history,
      { role: "user", content: data.message },
    ];
    const reply = await callGateway(messages);
    return { reply };
  });
