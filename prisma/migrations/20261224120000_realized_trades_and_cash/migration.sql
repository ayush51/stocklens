-- Dated realized trades (powers the dashboard's time-range realized P&L) and
-- the brokerage cash and crypto balances. Purely additive: one new table, two new
-- nullable columns — nothing existing is altered or dropped.
--
-- RealizedTrade is tenant data scoped through its Portfolio, exactly like
-- "Transaction": app_user gets CRUD gated by the same EXISTS-on-Portfolio
-- policy (Portfolio's own RLS is what limits the visible portfolios).
-- service_role_app (used by the sync) is covered by the default privileges
-- set in the rls_and_roles migration, but is granted explicitly here too so
-- this migration doesn't depend on that.

ALTER TABLE "BrokerageConnection" ADD COLUMN "cashBalance" DECIMAL(20,4);
ALTER TABLE "BrokerageConnection" ADD COLUMN "cryptoValue" DECIMAL(20,4);

CREATE TABLE "RealizedTrade" (
  "id" UUID NOT NULL,
  "portfolioId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "soldAt" TIMESTAMP(3) NOT NULL,
  "realizedGain" DECIMAL(20,4) NOT NULL,

  CONSTRAINT "RealizedTrade_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RealizedTrade_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "Portfolio"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "RealizedTrade_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "RealizedTrade_portfolioId_soldAt_idx" ON "RealizedTrade"("portfolioId", "soldAt");
CREATE INDEX "RealizedTrade_companyId_idx" ON "RealizedTrade"("companyId");

GRANT SELECT, INSERT, UPDATE, DELETE ON "RealizedTrade" TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON "RealizedTrade" TO service_role_app;

ALTER TABLE "RealizedTrade" ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "RealizedTrade"
  USING (EXISTS (SELECT 1 FROM "Portfolio" p WHERE p.id = "portfolioId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "Portfolio" p WHERE p.id = "portfolioId"));
