
-- Feature usage counter (lifetime free quota)
CREATE TABLE public.feature_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feature text NOT NULL,
  used_count integer NOT NULL DEFAULT 0,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, feature)
);
GRANT SELECT, INSERT, UPDATE ON public.feature_usage TO authenticated;
GRANT ALL ON public.feature_usage TO service_role;
ALTER TABLE public.feature_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own usage" ON public.feature_usage FOR ALL TO authenticated USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
CREATE TRIGGER feature_usage_touch BEFORE UPDATE ON public.feature_usage FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Matchmaking queue (human)
CREATE TABLE public.matchmaking_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  rating_target integer NOT NULL,
  time_mode text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 minutes',
  matched_with uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.matchmaking_queue TO authenticated;
GRANT ALL ON public.matchmaking_queue TO service_role;
ALTER TABLE public.matchmaking_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "queue read" ON public.matchmaking_queue FOR SELECT TO authenticated USING (true);
CREATE POLICY "queue own write" ON public.matchmaking_queue FOR INSERT TO authenticated WITH CHECK (auth.uid()=user_id);
CREATE POLICY "queue own update" ON public.matchmaking_queue FOR UPDATE TO authenticated USING (auth.uid()=user_id OR auth.uid()=matched_with);
CREATE POLICY "queue own delete" ON public.matchmaking_queue FOR DELETE TO authenticated USING (auth.uid()=user_id);

-- Friendships
CREATE TABLE public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending', -- pending | accepted | blocked
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (requester_id, addressee_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.friendships TO authenticated;
GRANT ALL ON public.friendships TO service_role;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "friendship read" ON public.friendships FOR SELECT TO authenticated USING (auth.uid()=requester_id OR auth.uid()=addressee_id);
CREATE POLICY "friendship insert" ON public.friendships FOR INSERT TO authenticated WITH CHECK (auth.uid()=requester_id);
CREATE POLICY "friendship update" ON public.friendships FOR UPDATE TO authenticated USING (auth.uid()=requester_id OR auth.uid()=addressee_id);
CREATE POLICY "friendship delete" ON public.friendships FOR DELETE TO authenticated USING (auth.uid()=requester_id OR auth.uid()=addressee_id);
CREATE TRIGGER friendships_touch BEFORE UPDATE ON public.friendships FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Direct messages
CREATE TABLE public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dm_pair ON public.direct_messages(sender_id, recipient_id, created_at DESC);
CREATE INDEX dm_recipient ON public.direct_messages(recipient_id, read_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.direct_messages TO authenticated;
GRANT ALL ON public.direct_messages TO service_role;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dm read" ON public.direct_messages FOR SELECT TO authenticated USING (auth.uid()=sender_id OR auth.uid()=recipient_id);
CREATE POLICY "dm send" ON public.direct_messages FOR INSERT TO authenticated WITH CHECK (auth.uid()=sender_id);
CREATE POLICY "dm mark read" ON public.direct_messages FOR UPDATE TO authenticated USING (auth.uid()=recipient_id) WITH CHECK (auth.uid()=recipient_id);

-- Social posts
CREATE TABLE public.social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text,
  media_url text,
  media_kind text, -- image | video | null
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX social_posts_feed ON public.social_posts(created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_posts TO authenticated;
GRANT ALL ON public.social_posts TO service_role;
ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "post read" ON public.social_posts FOR SELECT TO authenticated USING (expires_at IS NULL OR expires_at > now());
CREATE POLICY "post own" ON public.social_posts FOR INSERT TO authenticated WITH CHECK (auth.uid()=user_id);
CREATE POLICY "post own update" ON public.social_posts FOR UPDATE TO authenticated USING (auth.uid()=user_id);
CREATE POLICY "post own delete" ON public.social_posts FOR DELETE TO authenticated USING (auth.uid()=user_id);

CREATE TABLE public.social_likes (
  post_id uuid NOT NULL REFERENCES public.social_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.social_likes TO authenticated;
GRANT ALL ON public.social_likes TO service_role;
ALTER TABLE public.social_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "like read" ON public.social_likes FOR SELECT TO authenticated USING (true);
CREATE POLICY "like own" ON public.social_likes FOR INSERT TO authenticated WITH CHECK (auth.uid()=user_id);
CREATE POLICY "like own del" ON public.social_likes FOR DELETE TO authenticated USING (auth.uid()=user_id);

CREATE TABLE public.social_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.social_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comments_post ON public.social_comments(post_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.social_comments TO authenticated;
GRANT ALL ON public.social_comments TO service_role;
ALTER TABLE public.social_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "c read" ON public.social_comments FOR SELECT TO authenticated USING (true);
CREATE POLICY "c own" ON public.social_comments FOR INSERT TO authenticated WITH CHECK (auth.uid()=user_id);
CREATE POLICY "c own del" ON public.social_comments FOR DELETE TO authenticated USING (auth.uid()=user_id);

-- FIDE games (manual entry / import)
CREATE TABLE public.fide_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tournament text,
  white_name text NOT NULL,
  black_name text NOT NULL,
  white_rating integer,
  black_rating integer,
  result text NOT NULL, -- 1-0 | 0-1 | 1/2-1/2
  played_on date,
  time_class text DEFAULT 'classical',
  pgn text,
  source text DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fide_user ON public.fide_games(user_id, played_on DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fide_games TO authenticated;
GRANT ALL ON public.fide_games TO service_role;
ALTER TABLE public.fide_games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fide own" ON public.fide_games FOR ALL TO authenticated USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);

-- Realtime for DM
ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.matchmaking_queue;
