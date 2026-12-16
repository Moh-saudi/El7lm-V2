-- ==============================================================================
-- Migration: 20261216_players_feed_index.sql
-- Purpose: Eliminate ~469ms sequential scan/sort on paginated public players feed
--          (WHERE ("isDeleted" IS NULL OR "isDeleted" = false)
--           ORDER BY updated_at DESC NULLS LAST, id DESC)
-- Safety: Idempotent & additive.
-- ==============================================================================

CREATE INDEX IF NOT EXISTS "idx_players_active_updated_id"
  ON public.players ("updated_at" DESC NULLS LAST, id DESC)
  WHERE ("isDeleted" IS NULL OR "isDeleted" = false);

CREATE INDEX IF NOT EXISTS "idx_messages_receiver_timestamp"
  ON public.messages ("receiverId", "timestamp" DESC NULLS LAST);
