-- Fix RLS for messages table
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read messages" ON public.messages;
DROP POLICY IF EXISTS "Allow insert messages" ON public.messages;

CREATE POLICY "Allow read messages"
ON public.messages
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Allow insert messages"
ON public.messages
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);
