"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** How often an open, visible tab re-fetches its server data. */
const REFRESH_INTERVAL_MS = 60_000;

/**
 * Keeps an open tab from showing stale holdings or prices: re-runs the
 * current page's server components every minute while the tab is visible,
 * and once immediately when the user switches back to it. Client state
 * (open dialogs, form input) is preserved by router.refresh().
 */
export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };

    const interval = setInterval(refreshIfVisible, REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [router]);

  return null;
}
