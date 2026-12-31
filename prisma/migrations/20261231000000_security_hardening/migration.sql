-- Security hardening (see the Dec 2026 audit).
--
-- 1. Workspace / WorkspaceMember: the app only ever creates these through
--    app_private.bootstrap_workspace() (SECURITY DEFINER), and never edits or
--    deletes them. The old policies let any signed-in user insert a
--    membership row (with role OWNER) into ANY workspace, so remove the write
--    paths for app_user entirely.
-- 2. AISummary: members could write the shared (workspaceId IS NULL) rows that
--    every tenant reads. Reads of shared rows stay; writes need a real workspace.
-- 3. AuditLog: append-only for app_user, and the row's user must be the caller.
-- 4. RateLimit: atomic counters for the app's rate limiter (service role only).
-- 5. Supabase's anon/authenticated roles get no rights on this schema; the app
--    reaches the database only through Prisma as app_user / service_role_app.
-- 6. SECURITY DEFINER helpers: pin search_path (incl. pg_temp last) and limit EXECUTE.

-- ── 1. Workspace / WorkspaceMember ───────────────────────────
DROP POLICY IF EXISTS workspace_insert ON "Workspace";
DROP POLICY IF EXISTS workspace_delete ON "Workspace";
DROP POLICY IF EXISTS workspace_member_insert ON "WorkspaceMember";
DROP POLICY IF EXISTS workspace_member_update ON "WorkspaceMember";
DROP POLICY IF EXISTS workspace_member_delete ON "WorkspaceMember";

REVOKE INSERT, DELETE ON "Workspace" FROM app_user;
REVOKE INSERT, UPDATE, DELETE ON "WorkspaceMember" FROM app_user;

-- workspace_update stays (renameWorkspace); add the missing WITH CHECK.
DROP POLICY IF EXISTS workspace_update ON "Workspace";
CREATE POLICY workspace_update ON "Workspace"
  FOR UPDATE
  USING (id IN (SELECT app_private.current_user_workspace_ids()))
  WITH CHECK (id IN (SELECT app_private.current_user_workspace_ids()));

-- ── 2. AISummary ─────────────────────────────────────────────
DROP POLICY IF EXISTS tenant_isolation ON "AISummary";
CREATE POLICY ai_summary_select ON "AISummary"
  FOR SELECT
  USING ("workspaceId" IS NULL OR "workspaceId" IN (SELECT app_private.current_user_workspace_ids()));
CREATE POLICY ai_summary_insert ON "AISummary"
  FOR INSERT
  WITH CHECK ("workspaceId" IN (SELECT app_private.current_user_workspace_ids()));
CREATE POLICY ai_summary_update ON "AISummary"
  FOR UPDATE
  USING ("workspaceId" IN (SELECT app_private.current_user_workspace_ids()))
  WITH CHECK ("workspaceId" IN (SELECT app_private.current_user_workspace_ids()));
CREATE POLICY ai_summary_delete ON "AISummary"
  FOR DELETE
  USING ("workspaceId" IN (SELECT app_private.current_user_workspace_ids()));

-- ── 3. AuditLog: append-only ─────────────────────────────────
DROP POLICY IF EXISTS tenant_isolation ON "AuditLog";
REVOKE UPDATE, DELETE ON "AuditLog" FROM app_user;
CREATE POLICY audit_log_select ON "AuditLog"
  FOR SELECT
  USING ("workspaceId" IN (SELECT app_private.current_user_workspace_ids()));
CREATE POLICY audit_log_insert ON "AuditLog"
  FOR INSERT
  WITH CHECK (
    "userId" = auth.uid()
    AND "workspaceId" IN (SELECT app_private.current_user_workspace_ids())
  );

-- ── 4. RateLimit ─────────────────────────────────────────────
CREATE TABLE "RateLimit" (
  "key" TEXT NOT NULL,
  "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "count" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);
ALTER TABLE "RateLimit" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON "RateLimit" TO service_role_app;

-- ── 5. No rights for Supabase's API roles ────────────────────
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON SCHEMA app_private FROM %I', r);
      BEGIN
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
        EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', r);
      EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'could not alter default privileges for %', r;
      END;
    END IF;
  END LOOP;
END $$;

-- ── 6. SECURITY DEFINER helpers ──────────────────────────────
ALTER FUNCTION app_private.current_user_workspace_ids() SET search_path = public, pg_temp;
ALTER FUNCTION app_private.bootstrap_workspace(UUID, TEXT, UUID, UUID) SET search_path = public, pg_temp;
REVOKE EXECUTE ON FUNCTION app_private.current_user_workspace_ids() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION app_private.bootstrap_workspace(UUID, TEXT, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.current_user_workspace_ids() TO app_user, service_role_app;
GRANT EXECUTE ON FUNCTION app_private.bootstrap_workspace(UUID, TEXT, UUID, UUID) TO app_user;
