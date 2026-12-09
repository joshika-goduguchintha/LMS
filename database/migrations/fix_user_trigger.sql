-- ============================================================
-- Fix: Database error creating new user in Supabase
-- Run this in your Supabase SQL Editor (SQL Editor tab)
-- ============================================================

-- Option A (Recommended): Drop the problematic trigger on auth.users.
-- Since the Node.js backend already creates & upserts the profile directly
-- with full details (department, studentId, role, etc.), this trigger is not needed.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Option B: If you prefer keeping the trigger, this updated version includes:
-- 1) Explicit public schema reference
-- 2) SET search_path = public (required by Supabase GoTrue daemon)
-- 3) ON CONFLICT DO UPDATE
-- 4) EXCEPTION block so user registration in auth.users is never aborted!
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, must_change_password)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'student'),
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
