"use client";

import type { SkyPalette } from "@/lib/sky";

interface SkyBackgroundProps {
  palette: SkyPalette;
}

export function SkyBackground({ palette }: SkyBackgroundProps) {
  return (
    <div aria-hidden="true" className="focus-atmosphere">
      <div
        className="focus-atmosphere-glow"
        style={{ opacity: 0.34 + palette.progress * 0.22 }}
      />
      <div
        className="focus-atmosphere-glow focus-atmosphere-glow-secondary"
        style={{ opacity: 0.34 + palette.progress * 0.18 }}
      />
      <div className="focus-atmosphere-grid" />
    </div>
  );
}