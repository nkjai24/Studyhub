-- setup_studyhub_features.sql

-- 1. ENUMS
DO $$ BEGIN
    CREATE TYPE user_group AS ENUM ('school', 'college');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE app_role AS ENUM ('admin', 'user');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. TABLES

-- user_groups table
CREATE TABLE IF NOT EXISTS public.user_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

INSERT INTO public.user_groups (name, description)
VALUES ('school', 'School Friends'), ('college', 'College Friends')
ON CONFLICT (name) DO NOTHING;

-- invite_codes
CREATE TABLE IF NOT EXISTS public.invite_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,
    target_group user_group NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- channels
CREATE TABLE IF NOT EXISTS public.channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    channel_group user_group NOT NULL,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- messages
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID REFERENCES public.channels(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    content TEXT,
    file_url TEXT,
    file_type TEXT,
    reply_to UUID,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- exams
CREATE TABLE IF NOT EXISTS public.exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    duration_minutes INTEGER DEFAULT 30,
    active BOOLEAN DEFAULT true,
    questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    test_group user_group NOT NULL,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- scores
CREATE TABLE IF NOT EXISTS public.scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    test_id UUID REFERENCES public.exams(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    completed_at TIMESTAMPTZ DEFAULT now()
);

-- files
CREATE TABLE IF NOT EXISTS public.files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID REFERENCES public.channels(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    type TEXT,
    size_bytes BIGINT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- profiles 
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    avatar_url TEXT,
    target_group user_group,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- user_roles
CREATE TABLE IF NOT EXISTS public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
    role app_role DEFAULT 'user',
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2.5 INDEXES
CREATE INDEX IF NOT EXISTS idx_messages_channel_id ON public.messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_messages_user_id ON public.messages(user_id);
CREATE INDEX IF NOT EXISTS idx_scores_user_id ON public.scores(user_id);
CREATE INDEX IF NOT EXISTS idx_scores_test_id ON public.scores(test_id);
CREATE INDEX IF NOT EXISTS idx_files_channel_id ON public.files(channel_id);
CREATE INDEX IF NOT EXISTS idx_channels_group ON public.channels(channel_group);

-- 3. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.user_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 4. HELPER FUNCTIONS FOR RLS
CREATE OR REPLACE FUNCTION public.has_role(_role app_role, _user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = _user_id AND role = _role
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.get_user_group(_user_id UUID)
RETURNS user_group AS $$
DECLARE
    ug user_group;
BEGIN
    SELECT target_group INTO ug FROM public.profiles WHERE user_id = _user_id;
    RETURN ug;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. POLICIES

-- invite_codes
CREATE POLICY "Anyone can read active invite codes" ON public.invite_codes FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage invite codes" ON public.invite_codes TO authenticated USING (has_role('admin', auth.uid()));

-- channels
CREATE POLICY "Users can view channels in their group" ON public.channels FOR SELECT TO authenticated
USING (channel_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()));
CREATE POLICY "Admins can manage channels" ON public.channels FOR ALL TO authenticated
USING (has_role('admin', auth.uid()));

-- messages
CREATE POLICY "Users can view messages in their group's channels" ON public.messages FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.channels c WHERE c.id = messages.channel_id AND (c.channel_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()))));
CREATE POLICY "Users can insert messages in their group's channels" ON public.messages FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.channels c WHERE c.id = messages.channel_id AND (c.channel_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()))));

-- exams
CREATE POLICY "Users can view exams in their group" ON public.exams FOR SELECT TO authenticated
USING (test_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()));
CREATE POLICY "Admins can manage exams" ON public.exams FOR ALL TO authenticated
USING (has_role('admin', auth.uid()));

-- scores
CREATE POLICY "Users can view their own scores" ON public.scores FOR SELECT TO authenticated
USING (user_id = auth.uid() OR has_role('admin', auth.uid()));
CREATE POLICY "Users can insert their own scores" ON public.scores FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

-- files
CREATE POLICY "Users can view files in their group" ON public.files FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.channels c WHERE c.id = files.channel_id AND (c.channel_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()))));
CREATE POLICY "Users can insert files in their group" ON public.files FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.channels c WHERE c.id = files.channel_id AND (c.channel_group = get_user_group(auth.uid()) OR has_role('admin', auth.uid()))));
CREATE POLICY "Users can delete their own files" ON public.files FOR DELETE TO authenticated
USING (user_id = auth.uid() OR has_role('admin', auth.uid()));

-- profiles & user_groups
CREATE POLICY "Users can view all user groups" ON public.user_groups FOR SELECT USING (true);
CREATE POLICY "Users can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- user_roles
CREATE POLICY "Users can view roles" ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL TO authenticated USING (has_role('admin', auth.uid()));

-- 6. REALTIME
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime;
COMMIT;
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- 7. STORAGE
INSERT INTO storage.buckets (id, name, public) VALUES ('studyhub-files', 'studyhub-files', false)
ON CONFLICT (id) DO UPDATE SET public = false;

CREATE POLICY "Authenticated users can read files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'studyhub-files');
CREATE POLICY "Authenticated users can upload files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'studyhub-files');

-- Helper to make sure an admin user exists for testing (optional but useful edge safety)
-- In production, admin roles should be given manually or via a secure function.
