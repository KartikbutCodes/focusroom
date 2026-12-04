"use client";

import { useEffect } from "react";

export function VisibilityMotionController() {
  useEffect(() => {
    function syncVisibility() {
      document.documentElement.dataset.motionPaused = String(
        document.visibilityState === "hidden",
      );
    }

    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () =>
      document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  return null;
}
