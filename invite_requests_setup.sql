-- Invite Requests Setup

-- 1. Create invite_requests table
CREATE TABLE IF NOT EXISTS public.invite_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Index for performance and uniqueness if needed
CREATE INDEX IF NOT EXISTS idx_invite_requests_email ON public.invite_requests(email);

-- 2. Enable RLS
ALTER TABLE public.invite_requests ENABLE ROW LEVEL SECURITY;

-- 3. Policies
-- Public can submit requests
CREATE POLICY "Public can submit invite requests" ON public.invite_requests FOR INSERT WITH CHECK (true);

-- Admins can view requests
CREATE POLICY "Admins can view invite requests" ON public.invite_requests FOR SELECT TO authenticated 
USING (EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
));

-- 4. RPC Function for requesting code
-- Ensure clean state by dropping existing function if it exists with a different signature
DROP FUNCTION IF EXISTS public.request_invite_code(TEXT);

CREATE OR REPLACE FUNCTION public.request_invite_code(input_email TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    new_code TEXT;
    random_group TEXT;
BEGIN
    -- 1. Generate random group
    IF random() < 0.5 THEN
        random_group := 'school';
    ELSE
        random_group := 'college';
    END IF;

    -- 2. Generate code
    new_code := UPPER(substring(md5(random()::text) from 1 for 8));

    -- 3. Record the request
    INSERT INTO public.invite_requests (email, status)
    VALUES (input_email, 'approved');

    -- 4. Create the invite code
    INSERT INTO public.invite_codes (code, target_group, is_active)
    VALUES (new_code, random_group::user_group, true);

    RETURN new_code;
END;
$$;

-- 5. REFRESH SCHEMA CACHE (REQUIRED for PostgREST to detect changes)
NOTIFY pgrst, 'reload schema';

-- 6. VERIFICATION QUERIES

-- Verify schema and function name
SELECT n.nspname AS schema, p.proname AS function
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE p.proname = 'request_invite_code';

-- Verify PostgREST visibility
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_name = 'request_invite_code';

-- Test function manually
-- SELECT public.request_invite_code('test@gmail.com');

-- 5. RPC Function for consuming an invite code (single-use validation)
-- Note: This function now only validates the code. Deactivation happens in the frontend after signup.
CREATE OR REPLACE FUNCTION public.consume_invite_code(input_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  group_name text;
BEGIN
  -- Normalize input
  input_code := TRIM(UPPER(input_code));

  -- Case-insensitive match
  SELECT target_group INTO group_name
  FROM public.invite_codes
  WHERE UPPER(code) = input_code
    AND is_active = true
  LIMIT 1;

  IF group_name IS NULL THEN
    RAISE EXCEPTION 'Invalid or expired invite code';
  END IF;

  RETURN group_name;
END;
$$;
