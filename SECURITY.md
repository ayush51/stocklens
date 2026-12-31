# Security

StockLens is a single-owner, private app. If you find a vulnerability, report it
privately to the repository owner (GitHub: open a private security advisory on
`ayush51/stocklens`) rather than a public issue.

Key rules the code relies on:

- The site never writes to Robinhood and stores no brokerage credentials.
  Brokerage data arrives only through `src/features/brokerage-sync`, run
  manually from a Claude session with the read-only Robinhood tools.
- Tenant data is protected by Postgres row-level security (`forUser(userId)`).
  The service-role client (`prismaService`) is for system jobs only.
- Secrets live in Vercel environment variables and local `.env*` files, which
  are gitignored.
