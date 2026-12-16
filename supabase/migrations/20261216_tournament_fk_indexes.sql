-- ==============================================================================
-- Migration: 20261216_tournament_fk_indexes.sql
-- Purpose: Add covering btree indexes for the 17 unindexed foreign keys on
--          tournament_* tables reported by Supabase Linter (0001_unindexed_foreign_keys).
-- Safety: Inspects pg_constraint so exact column lists match live constraints;
--         100% idempotent (CREATE INDEX IF NOT EXISTS).
-- ==============================================================================

DO $$
DECLARE
  fk record;
  cols_sql text;
  idx_name text;
BEGIN
  FOR fk IN
    SELECT
      c.conname,
      cls.relname AS table_name,
      c.conrelid,
      c.conkey
    FROM pg_constraint c
    JOIN pg_class cls ON cls.oid = c.conrelid
    JOIN pg_namespace ns ON ns.oid = cls.relnamespace
    WHERE ns.nspname = 'public'
      AND c.contype = 'f'
      AND c.conname IN (
        'tournament_groups_category_id_fkey',
        'tournament_match_events_player_id_fkey',
        'tournament_match_events_team_id_fkey',
        'tournament_matches_away_team_id_fkey',
        'tournament_matches_category_id_fkey',
        'tournament_matches_group_id_fkey',
        'tournament_matches_home_team_id_fkey',
        'tournament_matches_next_match_id_fkey',
        'tournament_matches_winner_id_fkey',
        'tournament_standings_category_id_fkey',
        'tournament_standings_team_id_fkey',
        'tournament_team_regs_category_id_fkey',
        'tournament_team_regs_tournament_id_fkey',
        'tournament_teams_category_id_fkey',
        'tournament_teams_group_id_fkey',
        'tournament_top_scorers_category_id_fkey',
        'tournament_top_scorers_player_id_fkey'
      )
  LOOP
    SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY ord.pos)
    INTO cols_sql
    FROM unnest(fk.conkey) WITH ORDINALITY AS ord(attnum, pos)
    JOIN pg_attribute a ON a.attrelid = fk.conrelid AND a.attnum = ord.attnum;

    idx_name := 'idx_' || left(fk.conname, 58);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (%s)', idx_name, fk.table_name, cols_sql);
  END LOOP;
END $$;
