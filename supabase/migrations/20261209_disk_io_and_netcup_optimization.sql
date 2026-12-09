-- ==============================================================================
-- Migration: 20261209_disk_io_and_netcup_optimization.sql
-- Purpose: Eliminate Supabase Disk IO spikes & make DB 100% portable to Netcup Postgres
-- Safety: Idempotent (IF NOT EXISTS / CREATE OR REPLACE). Safe to run anytime.
-- ==============================================================================

-- 1. NOTIFICATIONS (31,800+ rows — highest Disk IO table; handles NULLS LAST!)
CREATE INDEX IF NOT EXISTS "idx_notifications_user_created_nulls_last"
  ON public.notifications ("userId", "createdAt" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_notifications_user_unread"
  ON public.notifications ("userId")
  WHERE "isRead" IS DISTINCT FROM true;

CREATE INDEX IF NOT EXISTS "idx_interaction_notif_user_created_nulls_last"
  ON public.interaction_notifications ("userId", "createdAt" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_admin_notifications_unread"
  ON public.admin_notifications ("createdAt" DESC NULLS LAST)
  WHERE "isRead" IS DISTINCT FROM true;

CREATE INDEX IF NOT EXISTS "idx_broadcasts_created_nulls_last"
  ON public.broadcasts ("createdAt" DESC NULLS LAST);

-- 2. MESSAGES & CONVERSATIONS
CREATE INDEX IF NOT EXISTS "idx_messages_conversation_timestamp"
  ON public.messages ("conversationId", "timestamp" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_messages_conversation_created"
  ON public.messages ("conversationId", "createdAt" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_messages_receiver_unread"
  ON public.messages ("receiverId")
  WHERE "isRead" IS DISTINCT FROM true;

CREATE INDEX IF NOT EXISTS "idx_conversations_participants_gin"
  ON public.conversations USING GIN (participants jsonb_path_ops);

CREATE INDEX IF NOT EXISTS "idx_conversations_updated"
  ON public.conversations ("updatedAt" DESC NULLS LAST);

-- 3. OPPORTUNITIES & APPLICATIONS
CREATE INDEX IF NOT EXISTS "idx_opportunities_status_active_created"
  ON public.opportunities (status, "isActive", "createdAt" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_opportunities_organizer_created"
  ON public.opportunities ("organizerId", "createdAt" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_opportunity_apps_opp_player"
  ON public.opportunity_applications ("opportunityId", "playerId");

-- 4. AUTH, UID, PHONE & EMAIL INDEXES ACROSS ALL ACCOUNT TABLES
-- Ensures resolve_account_by_phone_variants & auth-provider fast-path use O(1) index scans
CREATE INDEX IF NOT EXISTS "idx_users_uid" ON public.users (uid) WHERE uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_users_email" ON public.users (email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_users_phone" ON public.users (phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_users_original_phone" ON public.users ("originalPhone") WHERE "originalPhone" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_users_phone_number" ON public.users ("phoneNumber") WHERE "phoneNumber" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_users_phone_normalized" ON public.users ("phoneNormalized") WHERE "phoneNormalized" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_players_uid" ON public.players (uid) WHERE uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_players_email" ON public.players (email) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_players_phone" ON public.players (phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_players_original_phone" ON public.players ("originalPhone") WHERE "originalPhone" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_players_phone_number" ON public.players ("phoneNumber") WHERE "phoneNumber" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_players_phone_normalized" ON public.players ("phoneNormalized") WHERE "phoneNormalized" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_clubs_uid" ON public.clubs (uid) WHERE uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_clubs_phone" ON public.clubs (phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_clubs_phone_normalized" ON public.clubs ("phoneNormalized") WHERE "phoneNormalized" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_academies_uid" ON public.academies (uid) WHERE uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_academies_phone" ON public.academies (phone) WHERE phone IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_agents_uid" ON public.agents (uid) WHERE uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_agents_phone" ON public.agents (phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_agents_phone_normalized" ON public.agents ("phoneNormalized") WHERE "phoneNormalized" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_trainers_uid" ON public.trainers (uid) WHERE uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_trainers_phone" ON public.trainers (phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_trainers_phone_normalized" ON public.trainers ("phoneNormalized") WHERE "phoneNormalized" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_marketers_uid" ON public.marketers (uid) WHERE uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_marketers_phone" ON public.marketers (phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_marketers_phone_normalized" ON public.marketers ("phoneNormalized") WHERE "phoneNormalized" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_employees_auth_user_id" ON public.employees ("authUserId") WHERE "authUserId" IS NOT NULL;

-- 5. OTP & CLEANUP OF EXPIRED ROWS (Reduces table bloat & dead tuples)
CREATE INDEX IF NOT EXISTS "idx_otp_verifications_expires"
  ON public.otp_verifications ("expiresAt");

DELETE FROM public.otp_verifications
WHERE "expiresAt" < NOW() - INTERVAL '1 day';

-- Optional cleanup of orphaned null-user legacy notifications
DELETE FROM public.notifications
WHERE "userId" IS NULL AND "createdAt" IS NULL;

-- 6. PORTABLE AUTH & PHONE RPCs (Required when migrating to self-hosted Netcup Supabase)
CREATE OR REPLACE FUNCTION public.resolve_legacy_auth_user(
  p_profile_email TEXT,
  p_constructed_email TEXT,
  p_legacy_id TEXT
)
RETURNS TABLE (auth_user_id UUID, auth_email TEXT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT u.id AS auth_user_id, u.email::text AS auth_email
  FROM auth.users u
  WHERE (p_profile_email <> '' AND lower(u.email) = lower(p_profile_email))
     OR (p_constructed_email <> '' AND lower(u.email) = lower(p_constructed_email))
     OR (p_legacy_id <> '' AND (
          u.raw_user_meta_data->>'firebase_uid' = p_legacy_id
       OR u.raw_user_meta_data->>'db_id' = p_legacy_id
     ))
  LIMIT 5;
$$;

REVOKE ALL ON FUNCTION public.resolve_legacy_auth_user(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_legacy_auth_user(TEXT, TEXT, TEXT) TO service_role;
