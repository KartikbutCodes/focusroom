"use client";

import type { SkyPalette } from "@/lib/sky";
import type { StudyThemeId } from "@/lib/types";
import { PixelRoomBackground } from "@/components/PixelRoomBackground";
import { RainyWindowCanvas } from "@/components/RainyWindowCanvas";
import { ThemeMesh } from "@/components/ThemeMesh";

interface SkyBackgroundProps {
  palette: SkyPalette;
  mood?: SkyMood;
  theme?: StudyThemeId;
}

export type SkyMood =
  | "idle"
  | "focus"
  | "break"
  | "distraction"
  | "completion"
  | "milestone";

export function SkyBackground({
  palette,
  mood = "idle",
  theme = "night-sky",
}: SkyBackgroundProps) {
  if (theme === "rainy-window") {
    return (
      <div
        aria-hidden="true"
        className="theme-atmosphere rainy-window-atmosphere"
      >
        <div className="rainy-window-glow" />
        <div className="atmosphere-noise" />
        <ThemeMesh className="theme-atmosphere-mesh rainy-window-mesh" />
        <div className="rainy-window-frame" />
        <RainyWindowCanvas />
      </div>
    );
  }
  if (theme === "pixel-room") return <PixelRoomBackground />;

  return (
    <div aria-hidden="true" className="focus-atmosphere" data-mood={mood}>
      <div className="atmosphere-noise" />
      <div
        className="focus-atmosphere-glow"
        style={{ opacity: 0.34 + palette.progress * 0.22 }}
      />
      <div
        className="focus-atmosphere-glow focus-atmosphere-glow-secondary"
        style={{ opacity: 0.34 + palette.progress * 0.18 }}
      />
      <div className="focus-atmosphere-glow focus-atmosphere-glow-tertiary" />
      <div className="focus-atmosphere-grid" />
      <ThemeMesh className="focus-atmosphere-mesh" animated />
    </div>
  );
}
