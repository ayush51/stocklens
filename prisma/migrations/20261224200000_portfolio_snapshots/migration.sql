-- Account-value history for the dashboard's value-over-time chart: one row
-- per brokerage sync. Purely additive — one new table, scoped through its
-- Portfolio exactly like "Transaction" and "RealizedTrade".

CREATE TABLE "PortfolioSnapshot" (
  "id" UUID NOT NULL,
  "portfolioId" UUID NOT NULL,
  "takenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "totalValue" DECIMAL(20,4) NOT NULL,
  "equityValue" DECIMAL(20,4) NOT NULL,
  "cash" DECIMAL(20,4) NOT NULL,
  "cryptoValue" DECIMAL(20,4) NOT NULL,

  CONSTRAINT "PortfolioSnapshot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PortfolioSnapshot_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "Portfolio"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "PortfolioSnapshot_portfolioId_takenAt_idx" ON "PortfolioSnapshot"("portfolioId", "takenAt");

GRANT SELECT, INSERT, UPDATE, DELETE ON "PortfolioSnapshot" TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON "PortfolioSnapshot" TO service_role_app;

ALTER TABLE "PortfolioSnapshot" ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "PortfolioSnapshot"
  USING (EXISTS (SELECT 1 FROM "Portfolio" p WHERE p.id = "portfolioId"))
  WITH CHECK (EXISTS (SELECT 1 FROM "Portfolio" p WHERE p.id = "portfolioId"));
