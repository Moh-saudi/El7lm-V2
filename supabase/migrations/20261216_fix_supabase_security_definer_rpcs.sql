-- ==============================================================================
-- Migration: 20261216_fix_supabase_security_definer_rpcs.sql
-- Purpose: Address Supabase Linter 0029_authenticated_security_definer_function_executable
--   1. Convert the 6 mark_*_read notification/message helper RPCs to SECURITY INVOKER
--      (with search_path = public) after verifying owner-only UPDATE RLS exists.
--   2. Revoke PUBLIC/anon/authenticated EXECUTE on unused assign_initial_account_role(text)
--      (kept callable by service_role only).
--   3. Keep approve_organization_join / reject_organization_join /
--      release_player_from_organization / request_organization_join as SECURITY DEFINER
--      (intentionally called by Flutter app mobile/lib/services/data_service.dart;
--      already locked down with auth.uid() checks and search_path = public).
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. Ensure single consolidated owner/admin UPDATE RLS on notification tables
--    so switching mark_*_read helpers to SECURITY INVOKER works cleanly.
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
  user_col text;
  owner_expr text;
  existing_admin record;
  existing_non_admin_cnt int;
  tbl_list text[] := ARRAY['interaction_notifications', 'smart_notifications'];
BEGIN
  FOREACH tbl IN ARRAY tbl_list LOOP
    -- Detect user column naming ("userId" vs user_id)
    SELECT column_name INTO user_col
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = tbl
      AND column_name IN ('userId', 'user_id')
    ORDER BY CASE column_name WHEN 'userId' THEN 1 ELSE 2 END
    LIMIT 1;

    IF user_col IS NULL THEN
      CONTINUE;
    END IF;

    owner_expr := format('%I = (select auth.uid())::text', user_col);

    SELECT count(*) INTO existing_non_admin_cnt
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = tbl
      AND cmd IN ('UPDATE', 'ALL')
      AND policyname NOT IN ('admin_update_access', 'admin_full_access')
      AND ('authenticated' = ANY(roles) OR 'public' = ANY(roles));

    IF existing_non_admin_cnt > 0 THEN
      -- Owner UPDATE/ALL policy already exists
      CONTINUE;
    END IF;

    SELECT * INTO existing_admin
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = tbl
      AND policyname = 'admin_update_access'
      AND cmd = 'UPDATE'
    LIMIT 1;

    IF existing_admin.policyname IS NOT NULL THEN
      EXECUTE format('DROP POLICY %I ON public.%I', existing_admin.policyname, tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((%s) OR (%s)) WITH CHECK ((%s) OR (%s))',
        tbl || '_authenticated_or_admin_update',
        tbl,
        owner_expr,
        coalesce(existing_admin.qual, 'false'),
        owner_expr,
        coalesce(existing_admin.with_check, existing_admin.qual, 'false')
      );
    ELSE
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
        tbl || '_owner_update',
        tbl,
        owner_expr,
        owner_expr
      );
    END IF;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 2. Switch mark_*_read functions to SECURITY INVOKER + fixed search_path
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  fn_sig text;
  fn_list text[] := ARRAY[
    'public.mark_all_smart_notifications_read()',
    'public.mark_interaction_notification_read(text)',
    'public.mark_join_request_notification_read(text)',
    'public.mark_message_read(text)',
    'public.mark_notification_read(text)',
    'public.mark_smart_notification_read(text)'
  ];
BEGIN
  FOREACH fn_sig IN ARRAY fn_list LOOP
    IF to_regprocedure(fn_sig) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION %s SECURITY INVOKER SET search_path = public', fn_sig);
    END IF;
  END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 3. Restrict unused assign_initial_account_role(text) to service_role only
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regprocedure('public.assign_initial_account_role(text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.assign_initial_account_role(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.assign_initial_account_role(text) TO service_role;
  END IF;
END $$;

COMMIT;
