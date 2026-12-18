-- JIVLO SETTINGS CENTER, PRIVACY ENFORCEMENT & 3-LAYER MODERATION SCHEMA
-- Extends existing auth.users without duplicating mobility_user_roles or driver tables.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'privacy_audience') THEN
    CREATE TYPE public.privacy_audience AS ENUM ('everyone', 'followers', 'friends', 'none');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'moderation_report_category') THEN
    CREATE TYPE public.moderation_report_category AS ENUM (
      'dangerous_content',
      'harassment',
      'fraud',
      'privacy_violation',
      'prohibited_sexual_content',
      'violence',
      'copyright_infringement',
      'other_violation'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'moderation_report_status') THEN
    CREATE TYPE public.moderation_report_status AS ENUM (
      'pending_ai',
      'under_moderator_review',
      'action_taken',
      'dismissed',
      'appeal_submitted',
      'appeal_approved',
      'appeal_rejected'
    );
  END IF;
END $$;

-- 1. Persistent User Settings, Privacy, Security & Content Preferences
CREATE TABLE IF NOT EXISTS public.user_preferences_and_privacy (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  username TEXT,
  date_of_birth DATE,
  private_account BOOLEAN NOT NULL DEFAULT false,
  who_can_view_videos public.privacy_audience NOT NULL DEFAULT 'everyone',
  who_can_view_profile public.privacy_audience NOT NULL DEFAULT 'everyone',
  who_can_message public.privacy_audience NOT NULL DEFAULT 'everyone',
  who_can_comment public.privacy_audience NOT NULL DEFAULT 'everyone',
  who_can_duet_remix public.privacy_audience NOT NULL DEFAULT 'everyone',
  who_can_mention_tag public.privacy_audience NOT NULL DEFAULT 'everyone',
  hidden_video_user_ids TEXT[] NOT NULL DEFAULT '{}',
  blocked_user_ids TEXT[] NOT NULL DEFAULT '{}',
  restricted_user_ids TEXT[] NOT NULL DEFAULT '{}',
  show_activity_status BOOLEAN NOT NULL DEFAULT true,
  hide_active_status BOOLEAN NOT NULL DEFAULT false,
  followers_list_visibility public.privacy_audience NOT NULL DEFAULT 'everyone',
  following_list_visibility public.privacy_audience NOT NULL DEFAULT 'everyone',
  allow_video_downloads public.privacy_audience NOT NULL DEFAULT 'everyone',
  save_watch_history BOOLEAN NOT NULL DEFAULT true,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT false,
  new_login_alerts BOOLEAN NOT NULL DEFAULT true,
  language_code TEXT NOT NULL DEFAULT 'id' CHECK (language_code IN ('id', 'en')),
  auto_detect_language BOOLEAN NOT NULL DEFAULT false,
  country_code TEXT NOT NULL DEFAULT 'ID',
  region_timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  date_format TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
  time_format TEXT NOT NULL DEFAULT '24h',
  content_filter_mode TEXT NOT NULL DEFAULT 'standard',
  hidden_keywords TEXT[] NOT NULL DEFAULT '{}',
  data_saver_enabled BOOLEAN NOT NULL DEFAULT false,
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_deactivated BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Account Verification Requests
CREATE TABLE IF NOT EXISTS public.account_verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  category TEXT NOT NULL,
  document_hint TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

-- 3. Three-Layer Moderation & Reporting Queue (AI Screening + Human Moderator + User Reports + Appeals)
CREATE TABLE IF NOT EXISTS public.user_reports_and_moderation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'video', 'user', 'product', 'comment', 'general')),
  target_id TEXT,
  target_title TEXT NOT NULL,
  category public.moderation_report_category NOT NULL,
  description TEXT NOT NULL,
  status public.moderation_report_status NOT NULL DEFAULT 'pending_ai',
  ai_risk_level TEXT NOT NULL DEFAULT 'medium',
  ai_confidence_pct INTEGER NOT NULL DEFAULT 75,
  matched_guideline_numbers INTEGER[] NOT NULL DEFAULT '{}',
  ai_summary TEXT NOT NULL,
  moderator_name TEXT,
  moderator_decision TEXT,
  moderator_action_applied TEXT,
  appeal_reason TEXT,
  appeal_submitted_at TIMESTAMPTZ,
  appeal_resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Device Sessions & Login History
CREATE TABLE IF NOT EXISTS public.user_sessions_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL,
  platform TEXT NOT NULL,
  location_label TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Server-side / DB-level privacy access check helper
CREATE OR REPLACE FUNCTION public.can_view_user_content(
  p_viewer_id UUID,
  p_owner_id UUID,
  p_content_kind TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_prefs public.user_preferences_and_privacy;
BEGIN
  IF p_viewer_id = p_owner_id THEN
    RETURN true;
  END IF;

  SELECT * INTO v_prefs
  FROM public.user_preferences_and_privacy
  WHERE user_id = p_owner_id;

  IF NOT FOUND THEN
    RETURN true;
  END IF;

  IF v_prefs.is_deactivated THEN
    RETURN false;
  END IF;

  IF p_viewer_id IS NOT NULL AND p_viewer_id::text = ANY(v_prefs.blocked_user_ids) THEN
    RETURN false;
  END IF;

  IF p_content_kind = 'video' AND p_viewer_id IS NOT NULL AND p_viewer_id::text = ANY(v_prefs.hidden_video_user_ids) THEN
    RETURN false;
  END IF;

  IF v_prefs.private_account THEN
    RETURN false;
  END IF;

  IF p_content_kind = 'profile' AND v_prefs.who_can_view_profile = 'none' THEN
    RETURN false;
  END IF;

  IF p_content_kind = 'video' AND v_prefs.who_can_view_videos = 'none' THEN
    RETURN false;
  END IF;

  IF p_content_kind = 'message' AND v_prefs.who_can_message = 'none' THEN
    RETURN false;
  END IF;

  RETURN true;
END;
$$;

-- Row-Level Security
ALTER TABLE public.user_preferences_and_privacy ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_reports_and_moderation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "prefs_owner_all" ON public.user_preferences_and_privacy
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "verification_owner_all" ON public.account_verification_requests
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "reports_reporter_own" ON public.user_reports_and_moderation
  FOR ALL USING (reporter_id = auth.uid()) WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "sessions_owner_all" ON public.user_sessions_log
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
