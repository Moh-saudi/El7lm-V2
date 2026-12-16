-- ==============================================================================
-- Migration: 20261216_fix_supabase_linter_rls_and_indexes.sql
-- Purpose: Resolve all Supabase Database Linter Performance warnings:
--   1. duplicate_index: Drop duplicate unique index on public.player_favorites
--   2. auth_rls_initplan: Wrap auth.uid() / auth.jwt() / auth.role() /
--      current_setting() inside (select ...) so Postgres caches InitPlan per query
--   3. multiple_permissive_policies: Scope service_role policies properly,
--      remove superseded legacy policies, split client_* write policies from
--      public_read_* on tournament_* tables, and consolidate admin_full_access
--      per (table, command) without altering any security permissions.
-- Safety: Atomic transaction (BEGIN; ... COMMIT;). Inspects live pg_policies so
--         every table's exact rule logic is preserved.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. DUPLICATE INDEX CLEANUP
-- ------------------------------------------------------------------------------
DROP INDEX IF EXISTS public.idx_player_favorites_composite_unique;

-- ------------------------------------------------------------------------------
-- 2. SERVICE ROLE POLICIES (Restrict TO service_role instead of public)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'service_role_all_notifications'
  ) THEN
    DROP POLICY "service_role_all_notifications" ON public.notifications;
    CREATE POLICY "service_role_all_notifications"
      ON public.notifications
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'messages' AND policyname = 'service_role_all_messages'
  ) THEN
    DROP POLICY "service_role_all_messages" ON public.messages;
    CREATE POLICY "service_role_all_messages"
      ON public.messages
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 3. HELPER: Wrap bare auth.<fn>() & current_setting() inside (select ...)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION pg_temp.wrap_auth_initplan(expr text)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  res text := expr;
BEGIN
  IF res IS NULL THEN
    RETURN NULL;
  END IF;

  -- Preserve already-wrapped InitPlan expressions before wrapping bare calls
  res := regexp_replace(res, '\(\s*select\s+auth\.uid\(\)(?:\s+as\s+\w+)?\s*\)', '__INIT_AUTH_UID__', 'gi');
  res := regexp_replace(res, '\(\s*select\s+auth\.jwt\(\)(?:\s+as\s+\w+)?\s*\)', '__INIT_AUTH_JWT__', 'gi');
  res := regexp_replace(res, '\(\s*select\s+auth\.role\(\)(?:\s+as\s+\w+)?\s*\)', '__INIT_AUTH_ROLE__', 'gi');
  res := regexp_replace(res, '\(\s*select\s+current_setting\(([^()]+)\)(?:\s+as\s+\w+)?\s*\)', '(select __LOCKED_CS__(\1))', 'gi');

  -- Wrap bare per-row calls
  res := regexp_replace(res, 'auth\.uid\(\)', '(select auth.uid())', 'gi');
  res := regexp_replace(res, 'auth\.jwt\(\)', '(select auth.jwt())', 'gi');
  res := regexp_replace(res, 'auth\.role\(\)', '(select auth.role())', 'gi');
  res := regexp_replace(res, 'current_setting\(([^()]+)\)', '(select current_setting(\1))', 'gi');

  -- Restore preserved expressions
  res := replace(res, '__INIT_AUTH_UID__', '(select auth.uid())');
  res := replace(res, '__INIT_AUTH_JWT__', '(select auth.jwt())');
  res := replace(res, '__INIT_AUTH_ROLE__', '(select auth.role())');
  res := replace(res, '__LOCKED_CS__(', 'current_setting(');

  RETURN res;
END;
$$;

-- Apply InitPlan wrapping to all affected policies flagged by the linter
DO $$
DECLARE
  pol record;
  roles_sql text;
  cmd_sql text;
  new_qual text;
  new_check text;
  stmt text;
  target_policies text[] := ARRAY[
    'players:players_update_own',
    'tournament_registrations:tournament_registration_owner_insert',
    'tournament_registrations:tournament_registration_owner_select',
    'tournament_clients:client_own_profile',
    'tournament_new:client_own_tournaments',
    'tournament_categories:client_categories',
    'tournament_groups:client_groups',
    'tournament_teams:client_teams',
    'tournament_players:client_players',
    'tournament_team_regs:client_team_regs',
    'tournament_matches:client_matches',
    'tournament_match_events:client_match_events',
    'tournament_standings:client_standings',
    'tournament_top_scorers:client_scorers',
    'tournament_notifications:client_notifications',
    'notifications:users_read_own_notifications',
    'messages:users_read_own_messages',
    'store_orders:store_orders_select_own',
    'store_orders:store_orders_insert_own'
  ];
BEGIN
  FOR pol IN
    SELECT *
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (tablename || ':' || policyname) = ANY(target_policies)
  LOOP
    new_qual := pg_temp.wrap_auth_initplan(pol.qual);
    new_check := pg_temp.wrap_auth_initplan(pol.with_check);

    SELECT string_agg(CASE WHEN r = 'public' THEN 'public' ELSE quote_ident(r) END, ', ')
    INTO roles_sql
    FROM unnest(pol.roles) AS r;

    cmd_sql := CASE pol.cmd
      WHEN 'ALL' THEN 'ALL'
      WHEN 'SELECT' THEN 'SELECT'
      WHEN 'INSERT' THEN 'INSERT'
      WHEN 'UPDATE' THEN 'UPDATE'
      WHEN 'DELETE' THEN 'DELETE'
      ELSE pol.cmd
    END;

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, pol.tablename);

    stmt := format(
      'CREATE POLICY %I ON public.%I AS %s FOR %s TO %s',
      pol.policyname,
      pol.tablename,
      pol.permissive,
      cmd_sql,
      roles_sql
    );

    IF new_qual IS NOT NULL THEN
      stmt := stmt || ' USING (' || new_qual || ')';
    END IF;
    IF new_check IS NOT NULL THEN
      stmt := stmt || ' WITH CHECK (' || new_check || ')';
    END IF;

    EXECUTE stmt;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 4. REMOVE SUPERSEDED DUPLICATE USER POLICIES
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  t text;
  entity_tables text[] := ARRAY['academies', 'agents', 'clubs', 'marketers', 'players', 'trainers'];
  p_own record;
  p_ent record;
  merged_using text;
  merged_check text;
BEGIN
  -- 4a. notifications: users_read_own_notifications already supersedes notifications_select_own
  IF EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'users_read_own_notifications'
  ) AND EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' AND policyname = 'notifications_select_own'
  ) THEN
    DROP POLICY "notifications_select_own" ON public.notifications;
  END IF;

  -- 4b. messages: users_read_own_messages already supersedes messages_select_participant
  IF EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'messages' AND policyname = 'users_read_own_messages'
  ) AND EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'messages' AND policyname = 'messages_select_participant'
  ) THEN
    DROP POLICY "messages_select_participant" ON public.messages;
  END IF;

  -- 4c. Entity tables: directory_authenticated_read (USING true) supersedes legacy <table_name>_select_auth
  FOREACH t IN ARRAY entity_tables LOOP
    IF EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND policyname = 'directory_authenticated_read' AND lower(coalesce(qual, '')) = 'true'
    ) THEN
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select_auth', t);
    END IF;
  END LOOP;

  -- 4d. players UPDATE: merge players_update_own into entity_owner_update
  SELECT * INTO p_own FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'players' AND policyname = 'players_update_own' LIMIT 1;

  SELECT * INTO p_ent FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'players' AND policyname = 'entity_owner_update' LIMIT 1;

  IF p_own.policyname IS NOT NULL AND p_ent.policyname IS NOT NULL THEN
    merged_using := '(' || coalesce(p_ent.qual, 'false') || ') OR (' || coalesce(p_own.qual, 'false') || ')';
    merged_check := '(' || coalesce(p_ent.with_check, p_ent.qual, 'false') || ') OR (' || coalesce(p_own.with_check, p_own.qual, 'false') || ')';
    DROP POLICY "players_update_own" ON public.players;
    DROP POLICY "entity_owner_update" ON public.players;
    EXECUTE format(
      'CREATE POLICY entity_owner_update ON public.players FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
      merged_using,
      merged_check
    );
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. SPLIT tournament_* client_* (FOR ALL) FROM public_read_* (FOR SELECT)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  item text[];
  pairs text[][] := ARRAY[
    ARRAY['tournament_new', 'client_own_tournaments', 'public_read_tournaments'],
    ARRAY['tournament_categories', 'client_categories', 'public_read_categories'],
    ARRAY['tournament_groups', 'client_groups', 'public_read_groups'],
    ARRAY['tournament_teams', 'client_teams', 'public_read_teams'],
    ARRAY['tournament_matches', 'client_matches', 'public_read_matches'],
    ARRAY['tournament_match_events', 'client_match_events', 'public_read_match_events'],
    ARRAY['tournament_standings', 'client_standings', 'public_read_standings'],
    ARRAY['tournament_top_scorers', 'client_scorers', 'public_read_scorers']
  ];
  t_name text;
  c_pol_name text;
  r_pol_name text;
  c_pol record;
  r_pol record;
  roles_sql text;
  merged_select text;
  write_check text;
BEGIN
  FOREACH item SLICE 1 IN ARRAY pairs LOOP
    t_name := item[1];
    c_pol_name := item[2];
    r_pol_name := item[3];

    SELECT * INTO c_pol FROM pg_policies
    WHERE schemaname = 'public' AND tablename = t_name AND policyname = c_pol_name AND cmd = 'ALL' LIMIT 1;

    SELECT * INTO r_pol FROM pg_policies
    WHERE schemaname = 'public' AND tablename = t_name AND policyname = r_pol_name AND cmd = 'SELECT' LIMIT 1;

    IF c_pol.policyname IS NOT NULL AND r_pol.policyname IS NOT NULL THEN
      SELECT string_agg(CASE WHEN r = 'public' THEN 'public' ELSE quote_ident(r) END, ', ')
      INTO roles_sql
      FROM unnest(c_pol.roles) AS r;

      write_check := coalesce(c_pol.with_check, c_pol.qual, 'true');

      -- Replace FOR ALL with explicit INSERT / UPDATE / DELETE policies
      EXECUTE format('DROP POLICY %I ON public.%I', c_pol_name, t_name);

      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR INSERT TO %s WITH CHECK (%s)',
        c_pol_name || '_insert', t_name, roles_sql, write_check
      );
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO %s USING (%s) WITH CHECK (%s)',
        c_pol_name || '_update', t_name, roles_sql, coalesce(c_pol.qual, 'true'), write_check
      );
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR DELETE TO %s USING (%s)',
        c_pol_name || '_delete', t_name, roles_sql, coalesce(c_pol.qual, 'true')
      );

      -- Preserve owner read visibility alongside public read in one unified SELECT policy
      IF lower(coalesce(r_pol.qual, '')) = 'true' THEN
        merged_select := 'true';
      ELSE
        merged_select := '(' || coalesce(r_pol.qual, 'false') || ') OR (' || coalesce(c_pol.qual, 'false') || ')';
      END IF;

      EXECUTE format('DROP POLICY %I ON public.%I', r_pol_name, t_name);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO public USING (%s)',
        r_pol_name, t_name, merged_select
      );
    END IF;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 6. CONSOLIDATE admin_full_access OVERLAPS PER (TABLE, COMMAND)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  adm record;
  cmd_name text;
  other_pols record;
  has_unrestricted_select boolean;
  anon_exprs text[];
  auth_using text[];
  auth_check text[];
  other_cnt int;
  p record;
BEGIN
  FOR adm IN
    SELECT *
    FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname = 'admin_full_access'
      AND cmd = 'ALL'
      AND permissive = 'PERMISSIVE'
  LOOP
    -- Drop the catch-all FOR ALL policy and replace cleanly per command
    EXECUTE format('DROP POLICY "admin_full_access" ON public.%I', adm.tablename);

    FOREACH cmd_name IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
      anon_exprs := ARRAY[]::text[];
      auth_using := ARRAY[]::text[];
      auth_check := ARRAY[]::text[];
      other_cnt := 0;
      has_unrestricted_select := false;

      FOR p IN
        SELECT *
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename = adm.tablename
          AND permissive = 'PERMISSIVE'
          AND cmd = cmd_name
          AND ('authenticated' = ANY(roles) OR 'public' = ANY(roles))
      LOOP
        other_cnt := other_cnt + 1;
        IF cmd_name = 'SELECT' AND lower(coalesce(p.qual, '')) = 'true' THEN
          has_unrestricted_select := true;
        END IF;

        IF 'anon' = ANY(p.roles) OR 'public' = ANY(p.roles) THEN
          -- Keep exact anon semantics if policy covered anon/public
          IF cmd_name = 'INSERT' THEN
            anon_exprs := anon_exprs || ('(' || coalesce(p.with_check, 'true') || ')');
          ELSE
            anon_exprs := anon_exprs || ('(' || coalesce(p.qual, 'true') || ')');
          END IF;
        END IF;

        IF cmd_name = 'INSERT' THEN
          auth_check := auth_check || ('(' || coalesce(p.with_check, 'true') || ')');
        ELSIF cmd_name = 'UPDATE' THEN
          auth_using := auth_using || ('(' || coalesce(p.qual, 'true') || ')');
          auth_check := auth_check || ('(' || coalesce(p.with_check, p.qual, 'true') || ')');
        ELSE
          auth_using := auth_using || ('(' || coalesce(p.qual, 'true') || ')');
        END IF;
      END LOOP;

      IF cmd_name = 'SELECT' AND has_unrestricted_select THEN
        -- Public/authenticated already has SELECT USING (true); no admin SELECT needed
        CONTINUE;
      END IF;

      IF other_cnt = 0 THEN
        -- Only admins have access for this command
        IF cmd_name = 'INSERT' THEN
          EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)',
            'admin_' || lower(cmd_name) || '_access',
            adm.tablename,
            coalesce(adm.with_check, adm.qual, 'true')
          );
        ELSIF cmd_name = 'UPDATE' THEN
          EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
            'admin_' || lower(cmd_name) || '_access',
            adm.tablename,
            coalesce(adm.qual, 'true'),
            coalesce(adm.with_check, adm.qual, 'true')
          );
        ELSE
          EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR %s TO authenticated USING (%s)',
            'admin_' || lower(cmd_name) || '_access',
            adm.tablename,
            cmd_name,
            coalesce(adm.qual, 'true')
          );
        END IF;
      ELSE
        -- Merge overlapping authenticated rules + admin_full_access into ONE authenticated policy
        -- and preserve any anon access cleanly on TO anon so anon/authenticated each have 1 policy
        FOR p IN
          SELECT *
          FROM pg_policies
          WHERE schemaname = 'public'
            AND tablename = adm.tablename
            AND permissive = 'PERMISSIVE'
            AND cmd = cmd_name
            AND ('authenticated' = ANY(roles) OR 'public' = ANY(roles))
        LOOP
          EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, adm.tablename);
        END LOOP;

        IF array_length(anon_exprs, 1) > 0 THEN
          IF cmd_name = 'INSERT' THEN
            EXECUTE format(
              'CREATE POLICY %I ON public.%I FOR INSERT TO anon WITH CHECK (%s)',
              adm.tablename || '_anon_' || lower(cmd_name),
              adm.tablename,
              array_to_string(anon_exprs, ' OR ')
            );
          ELSIF cmd_name = 'UPDATE' THEN
            EXECUTE format(
              'CREATE POLICY %I ON public.%I FOR UPDATE TO anon USING (%s) WITH CHECK (%s)',
              adm.tablename || '_anon_' || lower(cmd_name),
              adm.tablename,
              array_to_string(anon_exprs, ' OR '),
              array_to_string(anon_exprs, ' OR ')
            );
          ELSE
            EXECUTE format(
              'CREATE POLICY %I ON public.%I FOR %s TO anon USING (%s)',
              adm.tablename || '_anon_' || lower(cmd_name),
              adm.tablename,
              cmd_name,
              array_to_string(anon_exprs, ' OR ')
            );
          END IF;
        END IF;

        IF cmd_name = 'INSERT' THEN
          auth_check := auth_check || ('(' || coalesce(adm.with_check, adm.qual, 'true') || ')');
          EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (%s)',
            adm.tablename || '_authenticated_or_admin_' || lower(cmd_name),
            adm.tablename,
            array_to_string(auth_check, ' OR ')
          );
        ELSIF cmd_name = 'UPDATE' THEN
          auth_using := auth_using || ('(' || coalesce(adm.qual, 'true') || ')');
          auth_check := auth_check || ('(' || coalesce(adm.with_check, adm.qual, 'true') || ')');
          EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
            adm.tablename || '_authenticated_or_admin_' || lower(cmd_name),
            adm.tablename,
            array_to_string(auth_using, ' OR '),
            array_to_string(auth_check, ' OR ')
          );
        ELSE
          auth_using := auth_using || ('(' || coalesce(adm.qual, 'true') || ')');
          EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR %s TO authenticated USING (%s)',
            adm.tablename || '_authenticated_or_admin_' || lower(cmd_name),
            adm.tablename,
            cmd_name,
            array_to_string(auth_using, ' OR ')
          );
        END IF;
      END IF;
    END LOOP;
  END LOOP;
END $$;

COMMIT;
