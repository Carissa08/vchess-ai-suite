import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({ component: AuthPage });

function AuthPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) nav({ to: "/profile" }); }, [user, nav]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin + "/profile" },
        });
        if (error) throw error;
        toast.success(lang === "id" ? "Akun dibuat. Cek email Anda." : "Account created. Check your email.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e: any) { toast.error(e?.message || "Auth failed"); }
    finally { setBusy(false); }
  }

  async function google() {
    setBusy(true);
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) { toast.error((r.error as Error).message || "Google sign-in failed"); setBusy(false); return; }
    if (r.redirected) return;
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass p-8 space-y-5">
          <header>
            <h1 className="text-2xl font-bold">{mode === "signin" ? t("auth_signin") : t("auth_signup")}</h1>
          </header>
          <Button onClick={google} disabled={busy} variant="outline" className="w-full">
            {t("auth_google")}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px bg-border flex-1" /> OR <div className="h-px bg-border flex-1" />
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="text-xs uppercase tracking-widest text-muted-foreground">{t("auth_email")}</label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required className="bg-input/40" />
            </div>
            <div>
              <label className="text-xs uppercase tracking-widest text-muted-foreground">{t("auth_password")}</label>
              <Input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required minLength={6} className="bg-input/40" />
            </div>
            <Button type="submit" disabled={busy} className="w-full bg-gradient-to-r from-[var(--cyan)] to-[var(--violet)] text-background border-0">
              {busy && <Loader2 className="size-4 animate-spin" />} {mode === "signin" ? t("auth_signin") : t("auth_signup")}
            </Button>
          </form>
          <button onClick={() => setMode(m => m === "signin" ? "signup" : "signin")} className="text-xs text-muted-foreground hover:text-foreground w-full text-center">
            {mode === "signin" ? t("auth_toggle_signup") : t("auth_toggle_signin")}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
