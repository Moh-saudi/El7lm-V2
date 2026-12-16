-- ==============================================================================
-- Migration: 20261216_disk_io_email_and_opportunities_indexes.sql
-- Purpose: Eliminate sequential scans on email_logs, opportunity_applications,
--          featured opportunities, and entity email lookups during OAuth/reset.
-- Safety: 100% additive & idempotent (CREATE INDEX IF NOT EXISTS).
-- ==============================================================================

-- 1. EMAIL LOGS (Daily digest deduplication, Resend status sync, webhook lookup)
CREATE INDEX IF NOT EXISTS "idx_email_logs_type_sent_at"
  ON public.email_logs (type, "sentAt" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_email_logs_resend_id"
  ON public.email_logs ("resendId")
  WHERE "resendId" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_email_logs_to_type"
  ON public.email_logs ("to", type);

CREATE INDEX IF NOT EXISTS "idx_email_logs_status_sent_at"
  ON public.email_logs (status, "sentAt" DESC NULLS LAST);

-- 2. OPPORTUNITY APPLICATIONS (Sorted applicant & player dashboards)
CREATE INDEX IF NOT EXISTS "idx_opportunity_apps_opp_applied"
  ON public.opportunity_applications ("opportunityId", "appliedAt" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "idx_opportunity_apps_player_applied"
  ON public.opportunity_applications ("playerId", "appliedAt" DESC NULLS LAST);

-- 3. OPPORTUNITIES FEATURED FEED (Matches explore + daily digest ORDER BY)
CREATE INDEX IF NOT EXISTS "idx_opportunities_active_featured_created"
  ON public.opportunities (status, "isActive", "isFeatured" DESC NULLS LAST, "createdAt" DESC NULLS LAST);

-- 4. ENTITY EMAIL INDEXES (Fast OAuth linking & login email resolution)
CREATE INDEX IF NOT EXISTS "idx_clubs_email"
  ON public.clubs (email)
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_academies_email"
  ON public.academies (email)
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_agents_email"
  ON public.agents (email)
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_trainers_email"
  ON public.trainers (email)
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_marketers_email"
  ON public.marketers (email)
  WHERE email IS NOT NULL;
