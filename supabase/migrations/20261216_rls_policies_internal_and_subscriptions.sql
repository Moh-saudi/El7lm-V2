-- ==============================================================================
-- Migration: 20261216_rls_policies_internal_and_subscriptions.sql
-- Purpose: Resolve all 7 rls_enabled_no_policy notices cleanly:
--   1. public.subscriptions: Single consolidated owner+admin SELECT policy, and
--      admin-only INSERT/UPDATE/DELETE policies (server routes use service_role).
--      Uses (select auth.uid()) & (select private.is_admin()) so zero
--      auth_rls_initplan or multiple_permissive_policies warnings are created.
--   2. Internal backend tables (identity_aliases, media_moderation,
--      payment_targets, phone_accounts_index, phone_lookup_rate_limits, test):
--      Add explicit TO service_role policy so clients remain denied while
--      clearing rls_enabled_no_policy.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. public.subscriptions (Owner SELECT + Admin full management)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  has_userid_camel boolean;
  has_userid_snake boolean;
  has_is_admin boolean;
  owner_expr text := 'id = (select auth.uid())::text';
  admin_expr text := 'false';
  select_expr text;
BEGIN
  IF to_regclass('public.subscriptions') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'subscriptions' AND column_name = 'userId'
    ) INTO has_userid_camel;

    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'subscriptions' AND column_name = 'user_id'
    ) INTO has_userid_snake;

    SELECT to_regprocedure('private.is_admin()') IS NOT NULL INTO has_is_admin;

    IF has_userid_camel THEN
      owner_expr := owner_expr || ' OR "userId" = (select auth.uid())::text';
    END IF;
    IF has_userid_snake THEN
      owner_expr := owner_expr || ' OR user_id = (select auth.uid())::text';
    END IF;

    IF has_is_admin THEN
      admin_expr := '(select private.is_admin())';
      select_expr := '(' || owner_expr || ') OR ' || admin_expr;
    ELSE
      select_expr := owner_expr;
    END IF;

    EXECUTE 'ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY';

    -- Clear any older split policies first so we end up with 1 policy per action
    DROP POLICY IF EXISTS "subscriptions_select_own" ON public.subscriptions;
    DROP POLICY IF EXISTS "subscriptions_authenticated_or_admin_select" ON public.subscriptions;
    DROP POLICY IF EXISTS "admin_full_access" ON public.subscriptions;
    DROP POLICY IF EXISTS "admin_insert_access" ON public.subscriptions;
    DROP POLICY IF EXISTS "admin_update_access" ON public.subscriptions;
    DROP POLICY IF EXISTS "admin_delete_access" ON public.subscriptions;
    DROP POLICY IF EXISTS "subscriptions_admin_insert" ON public.subscriptions;
    DROP POLICY IF EXISTS "subscriptions_admin_update" ON public.subscriptions;
    DROP POLICY IF EXISTS "subscriptions_admin_delete" ON public.subscriptions;

    EXECUTE format(
      'CREATE POLICY subscriptions_authenticated_or_admin_select ON public.subscriptions FOR SELECT TO authenticated USING (%s)',
      select_expr
    );

    IF has_is_admin THEN
      EXECUTE format(
        'CREATE POLICY subscriptions_admin_insert ON public.subscriptions FOR INSERT TO authenticated WITH CHECK (%s)',
        admin_expr
      );
      EXECUTE format(
        'CREATE POLICY subscriptions_admin_update ON public.subscriptions FOR UPDATE TO authenticated USING (%s) WITH CHECK (%s)',
        admin_expr, admin_expr
      );
      EXECUTE format(
        'CREATE POLICY subscriptions_admin_delete ON public.subscriptions FOR DELETE TO authenticated USING (%s)',
        admin_expr
      );
    END IF;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. Service-role-only internal tables (Deny anon/authenticated, explicit service_role)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
  pol_name text;
  internal_tables text[] := ARRAY[
    'identity_aliases',
    'media_moderation',
    'payment_targets',
    'phone_accounts_index',
    'phone_lookup_rate_limits',
    'test'
  ];
BEGIN
  FOREACH tbl IN ARRAY internal_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      pol_name := 'service_role_all_' || tbl;
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol_name, tbl);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
        pol_name, tbl
      );
    END IF;
  END LOOP;
END $$;

COMMIT;
