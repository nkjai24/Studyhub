-- Migration: Smart Study Rooms & Sessions
-- Description: Creates the foundation for real-time study rooms and user session tracking.
-- Date: 2024-04-09

-- 1. Create study_rooms table
CREATE TABLE IF NOT EXISTS public.study_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create study_sessions table
CREATE TABLE IF NOT EXISTS public.study_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    room_id UUID REFERENCES public.study_rooms(id) ON DELETE CASCADE NOT NULL,
    started_at TIMESTAMPTZ DEFAULT now(),
    ended_at TIMESTAMPTZ,
    duration_minutes INTEGER,
    
    -- Ensure started_at is before ended_at
    CONSTRAINT study_sessions_time_check CHECK (ended_at IS NULL OR started_at <= ended_at)
);

-- 3. Optimization Indexes
CREATE INDEX IF NOT EXISTS idx_study_sessions_room_id ON public.study_sessions(room_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_id ON public.study_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_study_sessions_active ON public.study_sessions(room_id) WHERE ended_at IS NULL;

-- 4. Enable Row Level Security
ALTER TABLE public.study_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for study_rooms
DO $$ BEGIN
    DROP POLICY IF EXISTS "Public authenticated users can view rooms" ON public.study_rooms;
    CREATE POLICY "Public authenticated users can view rooms" ON public.study_rooms
    FOR SELECT TO authenticated USING (true);

    DROP POLICY IF EXISTS "Authenticated users can create rooms" ON public.study_rooms;
    CREATE POLICY "Authenticated users can create rooms" ON public.study_rooms
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = created_by);
END $$;

-- 6. RLS Policies for study_sessions
DO $$ BEGIN
    -- SELECT: All authenticated users can see sessions for presence tracking
    DROP POLICY IF EXISTS "Authenticated users can view all sessions" ON public.study_sessions;
    CREATE POLICY "Authenticated users can view all sessions" ON public.study_sessions
    FOR SELECT TO authenticated USING (true);

    -- INSERT: Users can only join a session as themselves
    DROP POLICY IF EXISTS "Users can insert their own sessions" ON public.study_sessions;
    CREATE POLICY "Users can insert their own sessions" ON public.study_sessions
    FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

    -- UPDATE: Users can only update their own sessions (e.g. to end them)
    DROP POLICY IF EXISTS "Users can update their own sessions" ON public.study_sessions;
    CREATE POLICY "Users can update their own sessions" ON public.study_sessions
    FOR UPDATE TO authenticated USING (auth.uid() = user_id);
END $$;

-- 7. Enable Realtime
-- Adding study_rooms to the supabase_realtime publication
BEGIN;
  DROP PUBLICATION IF EXISTS supabase_realtime;
  CREATE PUBLICATION supabase_realtime;
COMMIT;
ALTER PUBLICATION supabase_realtime ADD TABLE public.study_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.study_sessions;
