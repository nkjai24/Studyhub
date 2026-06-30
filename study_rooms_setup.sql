-- Create study_rooms table
CREATE TABLE IF NOT EXISTS public.study_rooms (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamp with time zone DEFAULT now()
);

-- Create study_sessions table
CREATE TABLE IF NOT EXISTS public.study_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    room_id uuid REFERENCES public.study_rooms(id) ON DELETE CASCADE,
    started_at timestamp with time zone DEFAULT now(),
    ended_at timestamp with time zone,
    duration_minutes int,
    CONSTRAINT study_sessions_time_check CHECK (ended_at IS NULL OR started_at <= ended_at)
);

-- Enable Row Level Security
ALTER TABLE public.study_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

-- Add policies for study_rooms
DROP POLICY IF EXISTS "Allow read rooms" ON public.study_rooms;
CREATE POLICY "Allow read rooms"
ON public.study_rooms
FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Authenticated users can create rooms" ON public.study_rooms;
CREATE POLICY "Authenticated users can create rooms"
ON public.study_rooms
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

-- Add policies for study_sessions
DROP POLICY IF EXISTS "Authenticated users can view all sessions" ON public.study_sessions;
CREATE POLICY "Authenticated users can view all sessions"
ON public.study_sessions
FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users manage own sessions" ON public.study_sessions;
CREATE POLICY "Users manage own sessions"
ON public.study_sessions
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Refresh Supabase schema cache
NOTIFY pgrst, 'reload schema';
