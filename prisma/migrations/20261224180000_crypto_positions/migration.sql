-- Per-coin crypto snapshot for the dashboard's crypto section. Purely
-- additive: one nullable column on a table that already has RLS and grants,
-- so no policy changes are needed.
ALTER TABLE "BrokerageConnection" ADD COLUMN "cryptoPositions" JSONB;
