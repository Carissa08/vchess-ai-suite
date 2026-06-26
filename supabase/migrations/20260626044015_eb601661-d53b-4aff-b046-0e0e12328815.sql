
-- Enums
CREATE TYPE public.app_role AS ENUM ('user','admin','developer');
CREATE TYPE public.premium_tier AS ENUM ('free','bronze','gold','diamond','family');
CREATE TYPE public.payment_status AS ENUM ('pending','verified','rejected','cancelled');

-- USER ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user reads own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- has_role function
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- Admin SELECT policy on user_roles
CREATE POLICY "admins read all roles" ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

-- PREMIUM SUBSCRIPTIONS
CREATE TABLE public.premium_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  tier public.premium_tier NOT NULL DEFAULT 'free',
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz, -- NULL = permanent
  source text DEFAULT 'manual',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.premium_subscriptions TO authenticated;
GRANT ALL ON public.premium_subscriptions TO service_role;
ALTER TABLE public.premium_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read subs" ON public.premium_subscriptions FOR SELECT USING (true);
CREATE POLICY "admin manage subs" ON public.premium_subscriptions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- PAYMENT REQUESTS
CREATE TABLE public.payment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  email text NOT NULL,
  tier public.premium_tier NOT NULL,
  duration text NOT NULL DEFAULT 'monthly', -- monthly/yearly/permanent
  amount_idr integer NOT NULL,
  proof_note text,
  whatsapp text,
  status public.payment_status NOT NULL DEFAULT 'pending',
  verification_token text UNIQUE DEFAULT encode(gen_random_bytes(18),'hex'),
  created_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  verified_by uuid REFERENCES auth.users(id)
);
GRANT SELECT, INSERT ON public.payment_requests TO authenticated;
GRANT ALL ON public.payment_requests TO service_role;
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user reads own pr" ON public.payment_requests FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "user inserts own pr" ON public.payment_requests FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "admin updates pr" ON public.payment_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- REDEEM CODES (code stored as sha256 hash; never plaintext)
CREATE TABLE public.redeem_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text NOT NULL UNIQUE,
  label text NOT NULL,
  grants_tier public.premium_tier NOT NULL DEFAULT 'diamond',
  grants_role public.app_role,
  duration_days integer, -- NULL = permanent
  max_uses integer, -- NULL = unlimited
  uses_count integer NOT NULL DEFAULT 0,
  single_use_per_user boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.redeem_codes TO service_role;
-- NO grants to authenticated/anon: codes only verified via SECURITY DEFINER rpc.
ALTER TABLE public.redeem_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin manage codes" ON public.redeem_codes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- REDEMPTIONS
CREATE TABLE public.redeem_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id uuid NOT NULL REFERENCES public.redeem_codes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(code_id, user_id)
);
GRANT SELECT ON public.redeem_redemptions TO authenticated;
GRANT ALL ON public.redeem_redemptions TO service_role;
ALTER TABLE public.redeem_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user reads own redemptions" ON public.redeem_redemptions FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));

-- ADMIN SETTINGS (key-value)
CREATE TABLE public.admin_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_settings TO anon, authenticated;
GRANT ALL ON public.admin_settings TO service_role;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read settings" ON public.admin_settings FOR SELECT USING (true);
CREATE POLICY "admin write settings" ON public.admin_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  kind text NOT NULL DEFAULT 'info',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user reads own notif" ON public.notifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "user updates own notif" ON public.notifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Extend profiles with extra platform usernames if missing
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS worldchess_username text,
  ADD COLUMN IF NOT EXISTS fide_id text,
  ADD COLUMN IF NOT EXISTS whatsapp text;

-- REDEEM RPC: verify and apply
CREATE OR REPLACE FUNCTION public.redeem_code(_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  _hash text;
  _row public.redeem_codes;
  _uid uuid := auth.uid();
  _expires timestamptz;
BEGIN
  IF _uid IS NULL THEN
    RETURN jsonb_build_object('ok',false,'error','not_authenticated');
  END IF;
  _hash := encode(extensions.digest(_code, 'sha256'), 'hex');
  SELECT * INTO _row FROM public.redeem_codes WHERE code_hash = _hash AND active = true;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok',false,'error','invalid_code');
  END IF;
  IF _row.max_uses IS NOT NULL AND _row.uses_count >= _row.max_uses THEN
    RETURN jsonb_build_object('ok',false,'error','code_exhausted');
  END IF;
  IF _row.single_use_per_user AND EXISTS (
    SELECT 1 FROM public.redeem_redemptions WHERE code_id = _row.id AND user_id = _uid
  ) THEN
    RETURN jsonb_build_object('ok',false,'error','already_redeemed');
  END IF;

  INSERT INTO public.redeem_redemptions(code_id, user_id) VALUES (_row.id, _uid);
  UPDATE public.redeem_codes SET uses_count = uses_count + 1 WHERE id = _row.id;

  _expires := CASE WHEN _row.duration_days IS NULL THEN NULL ELSE now() + (_row.duration_days || ' days')::interval END;
  INSERT INTO public.premium_subscriptions(user_id, tier, expires_at, source)
    VALUES (_uid, _row.grants_tier, _expires, 'redeem:'||_row.label)
    ON CONFLICT (user_id) DO UPDATE
      SET tier = EXCLUDED.tier, expires_at = EXCLUDED.expires_at,
          started_at = now(), source = EXCLUDED.source, updated_at = now();

  IF _row.grants_role IS NOT NULL THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (_uid, _row.grants_role)
      ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.notifications(user_id, title, body, kind)
    VALUES (_uid, 'Redeem Berhasil', 'Kode '||_row.label||' aktif: tier '||_row.grants_tier::text, 'success');

  RETURN jsonb_build_object('ok',true,'tier',_row.grants_tier,'expires_at',_expires);
END $$;
REVOKE ALL ON FUNCTION public.redeem_code(text) FROM public;
GRANT EXECUTE ON FUNCTION public.redeem_code(text) TO authenticated;

-- Auto-bootstrap admin role + diamond for laviola1427@gmail.com on signup
CREATE OR REPLACE FUNCTION public.bootstrap_admin_on_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF lower(NEW.email) = 'laviola1427@gmail.com' THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles(user_id, role) VALUES (NEW.id, 'developer') ON CONFLICT DO NOTHING;
    INSERT INTO public.premium_subscriptions(user_id, tier, expires_at, source)
      VALUES (NEW.id, 'diamond', NULL, 'bootstrap_admin')
      ON CONFLICT (user_id) DO UPDATE SET tier='diamond', expires_at=NULL, source='bootstrap_admin', updated_at=now();
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS bootstrap_admin_trigger ON auth.users;
CREATE TRIGGER bootstrap_admin_trigger AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.bootstrap_admin_on_signup();

-- Backfill for existing user
DO $$
DECLARE _uid uuid;
BEGIN
  SELECT id INTO _uid FROM auth.users WHERE lower(email) = 'laviola1427@gmail.com' LIMIT 1;
  IF _uid IS NOT NULL THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (_uid, 'admin') ON CONFLICT DO NOTHING;
    INSERT INTO public.user_roles(user_id, role) VALUES (_uid, 'developer') ON CONFLICT DO NOTHING;
    INSERT INTO public.premium_subscriptions(user_id, tier, expires_at, source)
      VALUES (_uid, 'diamond', NULL, 'bootstrap_admin')
      ON CONFLICT (user_id) DO UPDATE SET tier='diamond', expires_at=NULL, source='bootstrap_admin', updated_at=now();
  END IF;
END $$;

-- Seed admin settings defaults
INSERT INTO public.admin_settings(key, value) VALUES
  ('admin_email', '"laviola1427@gmail.com"'::jsonb),
  ('admin_whatsapp', '"6283166962111"'::jsonb),
  ('bank_name', '"BCA"'::jsonb),
  ('bank_account_name', '"Alisha Laviola"'::jsonb),
  ('bank_account_number', '"0000000000"'::jsonb),
  ('qris_url', '""'::jsonb),
  ('prices', '{
    "bronze": {"monthly": 39000, "yearly": 349000},
    "gold": {"monthly": 79000, "yearly": 749000},
    "diamond": {"monthly": 149000, "yearly": 1399000},
    "family": {"monthly": 269000, "yearly": 2699000}
  }'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Seed FreemiumVclip! redeem code (hashed)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
INSERT INTO public.redeem_codes(code_hash, label, grants_tier, grants_role, duration_days, max_uses, single_use_per_user, active)
VALUES (encode(digest('FreemiumVclip!','sha256'),'hex'),
        'DEV-FREEMIUM', 'diamond', 'developer', NULL, NULL, true, true)
ON CONFLICT (code_hash) DO NOTHING;
