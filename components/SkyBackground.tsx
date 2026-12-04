"use client";

import type { SkyPalette } from "@/lib/sky";
import type { StudyThemeId } from "@/lib/types";
import { PixelRoomBackground } from "@/components/PixelRoomBackground";
import { RainyWindowCanvas } from "@/components/RainyWindowCanvas";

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
        <div className="rainy-window-frame" />
        <RainyWindowCanvas />
      </div>
    );
  }
  if (theme === "pixel-room") return <PixelRoomBackground />;

  const horizontalLines = Array.from({ length: 19 }, (_, index) => {
    const y = 250 + index * 27;
    const wave = 38 + Math.cos(index * 0.48) * 18;
    return `M-80 ${y} C220 ${y - wave} 460 ${y + wave} 720 ${y + Math.sin(index * 0.4) * wave} S1120 ${y - wave * 0.8} 1520 ${y + wave * 0.35}`;
  });
  const verticalLines = Array.from({ length: 25 }, (_, index) => {
    const x = -80 + index * 64;
    const sway = Math.sin(index * 0.52) * 42;
    return `M${x} 180 C${x + sway} 310 ${x - sway} 500 ${x + sway * 0.45} 780`;
  });

  return (
    <div aria-hidden="true" className="focus-atmosphere" data-mood={mood}>
      <div
        className="focus-atmosphere-glow"
        style={{ opacity: 0.34 + palette.progress * 0.22 }}
      />
      <div
        className="focus-atmosphere-glow focus-atmosphere-glow-secondary"
        style={{ opacity: 0.34 + palette.progress * 0.18 }}
      />
      <div className="focus-atmosphere-grid" />
      <svg
        className="focus-atmosphere-mesh"
        viewBox="0 0 1440 780"
        preserveAspectRatio="none"
      >
        <g
          className="focus-atmosphere-mesh-drift"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.15"
        >
          <g className="focus-atmosphere-mesh-pulse">
            {horizontalLines.map((path, index) => (
              <path key={`horizontal-${index}`} d={path} opacity="0.48" />
            ))}
            {verticalLines.map((path, index) => (
              <path key={`vertical-${index}`} d={path} opacity="0.30" />
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
}
