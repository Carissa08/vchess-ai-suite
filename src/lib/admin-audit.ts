import { supabase } from "@/integrations/supabase/client";

type Args = {
  admin_id: string;
  admin_email?: string | null;
  action: string;
  target_kind: string;
  target_id?: string | null;
  target_label?: string | null;
  result?: "success" | "failed";
  details?: Record<string, unknown>;
};

export async function logAdminAction(a: Args) {
  try {
    await supabase.from("admin_audit_log").insert({
      admin_id: a.admin_id,
      admin_email: a.admin_email ?? null,
      action: a.action,
      target_kind: a.target_kind,
      target_id: a.target_id ?? null,
      target_label: a.target_label ?? null,
      result: a.result ?? "success",
      details: (a.details as never) ?? null,
    });
  } catch { /* audit best-effort */ }
}
