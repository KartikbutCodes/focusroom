"use client";

import { useEffect } from "react";

export function useScreenWakeLock(enabled: boolean, focusRunning: boolean) {
  useEffect(() => {
    if (!enabled || !focusRunning) return;

    const wakeLock = navigator.wakeLock;
    if (!wakeLock) return;

    let active = true;
    let requesting = false;
    let sentinel: WakeLockSentinel | null = null;

    async function acquire() {
      if (!active || isDocumentHidden() || sentinel || requesting) return;
      requesting = true;
      try {
        const requested = await wakeLock.request("screen");
        if (!active || isDocumentHidden()) {
          await requested.release().catch(() => undefined);
          return;
        }
        sentinel = requested;
      } catch {
        // Wake Lock is progressive enhancement; the timer remains usable.
      } finally {
        requesting = false;
      }
    }

    function handleVisibilityChange() {
      if (isDocumentHidden()) {
        const current = sentinel;
        sentinel = null;
        if (current) void current.release().catch(() => undefined);
      } else {
        void acquire();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    void acquire();

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (sentinel) void sentinel.release().catch(() => undefined);
    };
  }, [enabled, focusRunning]);
}

function isDocumentHidden(): boolean {
  return document.visibilityState === "hidden";
}
