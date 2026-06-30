-- Migration: Add target_group to profiles and sync with user_group
-- Date: 2024-04-09

-- 1. Add target_group column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'target_group') THEN
        ALTER TABLE public.profiles ADD COLUMN target_group user_group;
    END IF;
END $$;

-- 2. Migrate existing data from user_group to target_group
UPDATE public.profiles 
SET target_group = user_group 
WHERE target_group IS NULL AND user_group IS NOT NULL;

-- 3. Update handle_new_user trigger to include target_group from metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, user_id, display_name, target_group)
  VALUES (
    NEW.id, 
    NEW.id, 
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    (NEW.raw_user_meta_data->>'user_group')::user_group
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. Ensure RLS policies are updated if they refer to user_group
-- (Assuming they might need to be shifted to target_group later, but for now we keep both for safety)
