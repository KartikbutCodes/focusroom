"use client";

import type { SkyPalette } from "@/lib/sky";

interface StarSpec {
  id: number;
  left: string;
  top: string;
  sizePx: number;
  durationSec: number;
  delaySec: number;
}

/**
 * Deterministic star positions so server prerender and client hydration
 * always produce identical markup without Math.random() mismatches.
 */
const STARS: StarSpec[] = Array.from({ length: 52 }, (_, idx) => {
  const seedA = ((idx * 73 + 19) % 97) / 97;
  const seedB = ((idx * 41 + 53) % 89) / 89;
  const seedC = ((idx * 29 + 11) % 37) / 37;
  return {
    id: idx,
    left: `${(seedA * 96 + 2).toFixed(2)}%`,
    top: `${(seedB * 74 + 2).toFixed(2)}%`,
    sizePx: idx % 7 === 0 ? 2.5 : idx % 3 === 0 ? 2 : 1.5,
    durationSec: Number((3.6 + seedC * 4.4).toFixed(2)),
    delaySec: Number((seedA * 4).toFixed(2)),
  };
});

interface SkyBackgroundProps {
  palette: SkyPalette;
}

export function SkyBackground({ palette }: SkyBackgroundProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden transition-colors duration-1000"
      style={{
        background: `linear-gradient(180deg, ${palette.topColor} 0%, ${palette.midColor} 54%, ${palette.horizonColor} 100%)`,
      }}
    >
      {/* Subtle twinkling starfield that dims naturally as dawn approaches */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{ opacity: palette.starOpacity }}
      >
        {STARS.map((star) => (
          <span
            key={star.id}
            className="animate-star-twinkle absolute rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.65)]"
            style={{
              left: star.left,
              top: star.top,
              width: `${star.sizePx}px`,
              height: `${star.sizePx}px`,
              animationDuration: `${star.durationSec}s`,
              animationDelay: `${star.delaySec}s`,
            }}
          />
        ))}
      </div>

      {/* Soft horizon glow shifting from twilight violet to warm dawn amber */}
      <div
        className="animate-horizon-drift absolute -bottom-28 left-1/2 h-[380px] w-[125vw] -translate-x-1/2 rounded-full blur-3xl transition-colors duration-1000"
        style={{
          background: `radial-gradient(ellipse at center, ${palette.glowColor} 0%, transparent 70%)`,
        }}
      />

      {/* Quiet distant ridge silhouette grounding the horizon */}
      <svg
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-24 w-full opacity-35 sm:h-32"
      >
        <path
          d="M0,120 C220,76 380,136 620,96 C860,56 1080,128 1440,84 L1440,160 L0,160 Z"
          fill="#050814"
        />
      </svg>
    </div>
  );
}
