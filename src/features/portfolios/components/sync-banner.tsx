import { AlertTriangle, RefreshCw } from "lucide-react";

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

function ago(ms: number): string {
  const hours = Math.floor(ms / (60 * 60 * 1000));
  if (hours < 1) return "less than an hour ago";
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

/**
 * Positions, cash and trades only change when you ask for a sync — the site
 * never talks to Robinhood. This keeps that visible so old numbers aren't
 * mistaken for live ones (live prices are separate and refresh on their own).
 */
export function SyncBanner({ lastSyncedAt, now = new Date() }: { lastSyncedAt: Date | null; now?: Date }) {
  if (!lastSyncedAt) return null;
  const age = now.getTime() - lastSyncedAt.getTime();
  const stale = age > STALE_AFTER_MS;
  const Icon = stale ? AlertTriangle : RefreshCw;

  return (
    <p
      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
        stale
          ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
          : "text-muted-foreground"
      }`}
    >
      <Icon className="size-3.5 shrink-0" />
      <span>
        Holdings, cash and trades last synced {ago(age)} ({lastSyncedAt.toLocaleString()}).
        {stale ? " Ask Claude to sync your portfolio for fresh numbers." : " Prices update on their own."}
      </span>
    </p>
  );
}
